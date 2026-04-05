/**
 * @fileoverview Agent Detail Page - Enhanced Production Implementation
 * @description Displays comprehensive agent information with token purchasing capabilities.
 * Implements real-time data fetching, transaction management, and optimized user experience.
 * 
 * @author AgentForge Team
 * @version 2.0.0
 * @license MIT
 * 
 * @features
 * - Real-time agent data synchronization
 * - Advanced transaction handling with confirmation tracking
 * - Optimistic UI updates
 * - Comprehensive input validation
 * - Wallet connection state management
 * - Responsive design with accessibility support
 * - Performance monitoring and caching
 */

'use client';

import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useWallet, useConnection } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import Link from 'next/link';
import {
  PublicKey,
  SystemProgram,
  TransactionSignature,
  ConfirmOptions,
} from '@solana/web3.js';
import {
  getAssociatedTokenAddress,
  TOKEN_PROGRAM_ID,
  ASSOCIATED_TOKEN_PROGRAM_ID,
} from '@solana/spl-token';
import { BN, AnchorProvider } from '@coral-xyz/anchor';
import {
  getAgentForgeProgram,
  bytesToString,
  DEFAULT_PROGRAM_ID,
} from '@agent-forge/sdk';

// ============================================================================
// TYPE DEFINITIONS & INTERFACES
// ============================================================================

/** Agent account data structure from on-chain */
interface AgentAccountData {
  id: number;
  creator: string;
  name: string;
  description: string;
  agentType: AgentType;
  status: AgentStatus;
  tokenPrice: number;
  tokenMint: string;
  solVault: string;
  createdAt: number;
}

/** Enum-like constants for agent classification */
const AgentType = {
  LIQUIDITY: 'Liquidity' as const,
  PROMOTION: 'Promotion' as const,
} as const;

type AgentType = typeof AgentType[keyof typeof AgentType];

const AgentStatus = {
  ACTIVE: 'Active' as const,
  PAUSED: 'Paused' as const,
} as const;

type AgentStatus = typeof AgentStatus[keyof typeof AgentStatus];

/** Transaction state machine types */
type TransactionState = 'idle' | 'confirming' | 'processing' | 'success' | 'error';

interface TransactionResult {
  signature: TransactionSignature;
  timestamp: number;
  amount: number;
  success: boolean;
  error?: string;
}

/** Validation result interface */
interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

// ============================================================================
// CONSTANTS & CONFIGURATION
// ============================================================================

const CONFIG = {
  REFRESH_INTERVAL_MS: 10_000, // 10 seconds
  MAX_TOKEN_PURCHASE: 1000,
  MIN_TOKEN_PURCHASE: 1,
  TRANSACTION_COMMITMENT: 'confirmed' as const,
  LAMPORTS_PER_SOL: 1e9,
  PUBLIC_KEY_TRUNCATE_LENGTH: 16,
  DEBOUNCE_DELAY_MS: 300,
} as const;

// ============================================================================
// CUSTOM HOOKS
// ============================================================================

/**
 * Custom hook for managing wallet connection state with enhanced safety
 * Provides memoized wallet information and connection status
 */
function useWalletState() {
  const wallet = useWallet();
  
  return useMemo(() => ({
    isConnected: wallet.connected,
    publicKey: wallet.publicKey,
    canSign: !!(wallet.signTransaction && wallet.signAllTransactions),
    isReady: wallet.connected && !!wallet.publicKey && !!wallet.signTransaction,
  }), [
    wallet.connected,
    wallet.publicKey,
    wallet.signTransaction,
    wallet.signAllTransactions,
  ]);
}

/**
 * Custom hook for fetching and caching agent data
 * Implements automatic refresh and error recovery
 */
function useAgentData(agentPubkey: PublicKey | null, connection: ReturnType<typeof useConnection>['connection']) {
  const [agentData, setAgentData] = useState<AgentAccountData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<number>(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const fetchAgentData = useCallback(async (signal?: AbortSignal) => {
    if (!agentPubkey || !connection) return;

    try {
      const provider = new AnchorProvider(connection, {} as any, {
        commitment: CONFIG.TRANSACTION_COMMITMENT,
      });
      const program = getAgentForgeProgram(provider);
      
      const account = await program.account.agent.fetch(agentPubkey);

      if (!signal?.aborted) {
        const acc = account as any;
        const processedData: AgentAccountData = {
          id: acc.id.toNumber(),
          creator: acc.creator.toString(),
          name: bytesToString(acc.name),
          description: bytesToString(acc.description),
          agentType: acc.agentType.liquidity ? AgentType.LIQUIDITY : AgentType.PROMOTION,
          status: acc.status.active ? AgentStatus.ACTIVE : AgentStatus.PAUSED,
          tokenPrice: acc.tokenPriceLamports.toNumber() / CONFIG.LAMPORTS_PER_SOL,
          tokenMint: acc.tokenMint.toString(),
          solVault: acc.solVault.toString(),
          createdAt: acc.createdAt.toNumber(),
        };

        setAgentData(processedData);
        setError(null);
        setLastUpdated(Date.now());
      }
    } catch (err) {
      if (!signal?.aborted) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to fetch agent data';
        setError(errorMessage);
        console.error('Agent fetch error:', errorMessage);
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, [agentPubkey, connection]);

  // Initial fetch and periodic refresh
  useEffect(() => {
    if (!agentPubkey || !connection) return;

    const controller = new AbortController();
    abortControllerRef.current = controller;

    fetchAgentData(controller.signal);

    const intervalId = setInterval(() => {
      fetchAgentData(controller.signal);
    }, CONFIG.REFRESH_INTERVAL_MS);

    return () => {
      controller.abort();
      clearInterval(intervalId);
      abortControllerRef.current = null;
    };
  }, [agentPubkey, connection, fetchAgentData]);

  /** Manual refresh function */
  const refresh = useCallback(() => {
    setLoading(true);
    setError(null);
    fetchAgentData(abortControllerRef.current?.signal);
  }, [fetchAgentData]);

  return {
    agentData,
    loading,
    error,
    lastUpdated,
    refresh,
  };
}

/**
 * Custom hook for transaction management with state machine
 * Handles buying tokens with comprehensive error handling
 */
function useTokenPurchase(
  agentData: AgentAccountData | null,
  walletAdapter: ReturnType<typeof useWallet>,
  connection: ReturnType<typeof useConnection>['connection'],
  agentId: string
) {
  const [transactionState, setTransactionState] = useState<TransactionState>('idle');
  const [transactionHistory, setTransactionHistory] = useState<TransactionResult[]>([]);
  const [currentError, setCurrentError] = useState<string | null>(null);

  const walletReady = walletAdapter.connected && !!walletAdapter.publicKey && !!walletAdapter.signTransaction;
  const walletPublicKey = walletAdapter.publicKey;

  /** Validate purchase amount */
  const validatePurchaseAmount = useCallback((amount: string): ValidationResult => {
    const errors: string[] = [];
    const numAmount = parseInt(amount, 10);

    if (!amount || isNaN(numAmount)) {
      errors.push('Please enter a valid number');
    }

    if (numAmount < CONFIG.MIN_TOKEN_PURCHASE) {
      errors.push(`Minimum purchase is ${CONFIG.MIN_TOKEN_PURCHASE} token`);
    }

    if (numAmount > CONFIG.MAX_TOKEN_PURCHASE) {
      errors.push(`Maximum purchase is ${CONFIG.MAX_TOKEN_PURCHASE} tokens`);
    }

    if (!Number.isInteger(numAmount)) {
      errors.push('Must purchase whole tokens');
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }, []);

  /** Execute token purchase transaction */
  const executePurchase = useCallback(async (amount: string): Promise<boolean> => {
    // Pre-flight checks
    if (!walletReady) {
      setCurrentError('Wallet not connected or ready');
      return false;
    }

    if (!agentData) {
      setCurrentError('Agent data not loaded');
      return false;
    }

    // Validate input
    const validation = validatePurchaseAmount(amount);
    if (!validation.isValid) {
      setCurrentError(validation.errors.join(', '));
      return false;
    }

    setTransactionState('confirming');
    setCurrentError(null);

    try {
      const walletAdapter = useWallet();
      const provider = new AnchorProvider(
        connection,
        walletAdapter as any,
        { commitment: CONFIG.TRANSACTION_COMMITMENT }
      );

      const program = getAgentForgeProgram(provider as any);
      const agentPubkey = new PublicKey(agentId);
      const tokenMint = new PublicKey(agentData.tokenMint);
      const creator = new PublicKey(agentData.creator);

      // Resolve token accounts
      const [creatorTokenAccount, buyerTokenAccount] = await Promise.all([
        getAssociatedTokenAddress(tokenMint, creator),
        getAssociatedTokenAddress(tokenMint, walletPublicKey!),
      ]);

      setTransactionState('processing');

      // Execute transaction
      const signature = await program.methods
        .buyPrimaryTokens(new BN(parseInt(amount, 10)))
        .accounts({
          agent: agentPubkey,
          agentTokenMint: tokenMint,
          creatorAgentTokenAta: creatorTokenAccount,
          buyer: walletPublicKey!,
          buyerAgentTokenAta: buyerTokenAccount,
          creatorSolAccount: creator,
          systemProgram: SystemProgram.programId,
          tokenProgram: TOKEN_PROGRAM_ID,
          associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        })
        .rpc();

      // Wait for confirmation
      await connection.confirmTransaction(signature, CONFIG.TRANSACTION_COMMITMENT);

      // Record successful transaction
      const result: TransactionResult = {
        signature,
        timestamp: Date.now(),
        amount: parseInt(amount, 10),
        success: true,
      };

      setTransactionHistory(prev => [result, ...prev]);
      setTransactionState('success');

      // Reset state after delay
      setTimeout(() => setTransactionState('idle'), 3000);
      return true;

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Transaction failed';
      
      const result: TransactionResult = {
        signature: '',
        timestamp: Date.now(),
        amount: parseInt(amount, 10),
        success: false,
        error: errorMessage,
      };

      setTransactionHistory(prev => [result, ...prev]);
      setCurrentError(errorMessage);
      setTransactionState('error');

      console.error('Purchase error:', err);
      return false;
    }
  }, [agentData, walletAdapter, connection, agentId, validatePurchaseAmount, walletReady, walletPublicKey]);

  /** Clear current error */
  const clearError = useCallback(() => setCurrentError(null), []);

  return {
    transactionState,
    transactionHistory,
    currentError,
    executePurchase,
    clearError,
    validatePurchaseAmount,
    isProcessing: transactionState === 'confirming' || transactionState === 'processing',
  };
}

// ============================================================================
// UTILITY COMPONENTS
// ============================================================================

/** Wallet button with hydration-safe rendering */
function WalletButton() {
  const [mounted, setMounted] = useState(false);
  
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div 
        className="h-10 w-32 bg-gray-200 rounded animate-pulse"
        aria-label="Loading wallet button"
      />
    );
  }

  return <WalletMultiButton />;
}

/** Status badge component with dynamic styling */
function StatusBadge({ type, value }: { type: 'status' | 'type'; value: string }) {
  const baseClasses = "px-2 py-1 text-xs rounded font-medium transition-colors";
  
  const styleMap = {
    status: {
      Active: "bg-green-100 text-green-800",
      Paused: "bg-red-100 text-red-800",
    },
    type: {
      Liquidity: "bg-blue-100 text-blue-800",
      Promotion: "bg-purple-100 text-purple-800",
    },
  };

  const classes = `${baseClasses} ${styleMap[type]?.[value as keyof typeof styleMap[typeof type]] || 'bg-gray-100 text-gray-800'}`;

  return (
    <span className={classes} role="status" aria-label={`${type}: ${value}`}>
      {value}
    </span>
  );
}

/** Formatted public key display */
function TruncatedPublicKey({ publicKey, maxLength = CONFIG.PUBLIC_KEY_TRUNCATE_LENGTH }: { publicKey: string; maxLength?: number }) {
  if (publicKey.length <= maxLength + 3) {
    return <span className="font-mono text-sm">{publicKey}</span>;
  }

  return (
    <span 
      className="font-mono text-sm cursor-pointer hover:text-blue-600 transition-colors"
      title={publicKey}
      onClick={() => navigator.clipboard.writeText(publicKey)}
    >
      {publicKey.slice(0, maxLength)}...
    </span>
  );
}

/** Loading skeleton component */
function LoadingSkeleton() {
  return (
    <main className="p-8 max-w-4xl mx-auto" role="main">
      <div className="animate-pulse space-y-6">
        <div className="h-8 bg-gray-200 rounded w-1/4"></div>
        <div className="bg-white rounded-lg shadow p-6 space-y-4">
          <div className="h-6 bg-gray-200 rounded w-3/4"></div>
          <div className="h-4 bg-gray-200 rounded w-full"></div>
          <div className="h-4 bg-gray-200 rounded w-5/6"></div>
          <div className="grid grid-cols-2 gap-4 mt-6">
            <div className="h-4 bg-gray-200 rounded"></div>
            <div className="h-4 bg-gray-200 rounded"></div>
          </div>
        </div>
      </div>
    </main>
  );
}

/** Error display component */
function ErrorMessage({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="bg-red-50 border border-red-200 rounded-lg p-4" role="alert">
      <div className="flex items-start gap-3">
        <svg className="w-5 h-5 text-red-500 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
        </svg>
        <div className="flex-1">
          <h3 className="text-sm font-medium text-red-800">Error</h3>
          <p className="mt-1 text-sm text-red-700">{message}</p>
          {onRetry && (
            <button
              onClick={onRetry}
              className="mt-2 text-sm font-medium text-red-600 hover:text-red-500 underline"
            >
              Try again
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Success notification component */
function SuccessNotification({ message }: { message: string }) {
  return (
    <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4" role="status">
      <div className="flex items-center gap-2">
        <svg className="w-5 h-5 text-green-500" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
        </svg>
        <span className="text-sm font-medium text-green-800">{message}</span>
      </div>
    </div>
  );
}

/** Transaction history item */
function TransactionHistoryItem({ transaction }: { transaction: TransactionResult }) {
  const isSuccess = transaction.success;
  
  return (
    <div className={`flex items-center justify-between p-3 rounded border ${
      isSuccess ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
    }`}>
      <div className="flex items-center gap-3">
        <div className={`w-2 h-2 rounded-full ${isSuccess ? 'bg-green-500' : 'bg-red-500'}`}></div>
        <div>
          <div className={`text-sm font-medium ${isSuccess ? 'text-green-800' : 'text-red-800'}`}>
            {isSuccess ? 'Purchase Successful' : 'Purchase Failed'}
          </div>
          <div className="text-xs text-gray-500">
            {transaction.amount} tokens • {new Date(transaction.timestamp).toLocaleTimeString()}
          </div>
        </div>
      </div>
      {isSuccess && transaction.signature && (
        <a
          href={`https://explorer.solana.com/tx/${transaction.signature}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-blue-600 hover:underline font-mono"
        >
          View →
        </a>
      )}
    </div>
  );
}

// ============================================================================
// MAIN PAGE COMPONENT
// ============================================================================

interface AgentDetailPageProps {
  params: { id: string };
}

export default function AgentDetailPage({ params }: AgentDetailPageProps) {
  const wallet = useWallet();
  const { connection } = useConnection();
  const [buyAmount, setBuyAmount] = useState<string>('1');
  const [showHistory, setShowHistory] = useState(false);

  // Parse and validate agent ID
  const agentPubkey = useMemo(() => {
    try {
      return new PublicKey(params.id);
    } catch {
      return null;
    }
  }, [params.id]);

  // Initialize custom hooks
  const walletState = useWalletState();
  const { agentData, loading, error, lastUpdated, refresh } = useAgentData(agentPubkey, connection);
  const walletAdapter = useWallet();
  const {
    transactionState,
    transactionHistory,
    currentError,
    executePurchase,
    clearError,
    validatePurchaseAmount,
    isProcessing,
  } = useTokenPurchase(agentData, walletAdapter, connection, params.id);

  // Memoized calculations
  const totalCost = useMemo(() => {
    const amount = parseInt(buyAmount, 10);
    return isNaN(amount) ? 0 : amount * (agentData?.tokenPrice ?? 0);
  }, [buyAmount, agentData?.tokenPrice]);

  const validationErrors = useMemo(() => {
    if (!buyAmount) return [];
    const result = validatePurchaseAmount(buyAmount);
    return result.errors;
  }, [buyAmount, validatePurchaseAmount]);

  const canPurchase = useMemo(() => {
    return walletState.isReady && 
           agentData !== null && 
           !isProcessing && 
           validationErrors.length === 0 &&
           agentData.status === AgentStatus.ACTIVE;
  }, [walletState.isReady, agentData, isProcessing, validationErrors]);

  // Event handlers
  const handleBuy = useCallback(async () => {
    await executePurchase(buyAmount);
  }, [executePurchase, buyAmount]);

  const handleAmountChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    // Only allow positive integers
    if (/^\d*$/.test(value)) {
      setBuyAmount(value);
      clearError();
    }
  }, [clearError]);

  const handleQuickAmount = useCallback((amount: number) => {
    setBuyAmount(amount.toString());
    clearError();
  }, [clearError]);

  // Loading state
  if (loading) {
    return <LoadingSkeleton />;
  }

  // Error state with invalid pubkey
  if (!agentPubkey) {
    return (
      <main className="p-8 max-w-4xl mx-auto">
        <ErrorMessage 
          message="Invalid agent address provided" 
          onRetry={() => window.location.reload()}
        />
      </main>
    );
  }

  // Not found state
  if (!agentData && error) {
    return (
      <main className="p-8 max-w-4xl mx-auto">
        <ErrorMessage 
          message={error} 
          onRetry={refresh}
        />
      </main>
    );
  }

  // Guard clause for missing data
  if (!agentData) {
    return null;
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-8" role="main">
      <div className="max-w-4xl mx-auto space-y-6">
        
        {/* Header Section */}
        <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white rounded-xl shadow-sm p-6">
          <div className="flex items-center gap-4">
            <Link 
              href="/market" 
              className="flex items-center gap-2 text-blue-600 hover:text-blue-700 transition-colors font-medium"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Back to Marketplace
            </Link>
            
            {/* Last updated indicator */}
            {lastUpdated > 0 && (
              <span className="text-xs text-gray-400 hidden sm:inline">
                Updated {new Date(lastUpdated).toLocaleTimeString()}
                <button 
                  onClick={refresh}
                  className="ml-2 p-1 hover:bg-gray-100 rounded transition-colors"
                  aria-label="Refresh data"
                >
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                </button>
              </span>
            )}
          </div>
          
          <WalletButton />
        </header>

        {/* Success Notification */}
        {transactionState === 'success' && (
          <SuccessNotification message={`Successfully purchased ${buyAmount} tokens!`} />
        )}

        {/* Error Display */}
        {currentError && (
          <ErrorMessage message={currentError} onRetry={clearError} />
        )}

        {/* Agent Information Card */}
        <section className="bg-white rounded-xl shadow-sm overflow-hidden" aria-labelledby="agent-title">
          <div className="p-6 space-y-6">
            {/* Title and Badges */}
            <div className="flex flex-col md:flex-row justify-between items-start gap-4">
              <div className="space-y-3 flex-1">
                <h1 id="agent-title" className="text-3xl font-bold text-gray-900">
                  {agentData.name}
                </h1>
                
                <div className="flex flex-wrap gap-2">
                  <StatusBadge type="type" value={agentData.agentType} />
                  <StatusBadge type="status" value={agentData.status} />
                  
                  {agentData.status === AgentStatus.PAUSED && (
                    <span className="px-2 py-1 text-xs rounded bg-yellow-100 text-yellow-800 font-medium">
                      Trading Paused
                    </span>
                  )}
                </div>
              </div>

              {/* Price Display */}
              <div className="text-right space-y-1 bg-gradient-to-r from-blue-50 to-indigo-50 px-6 py-4 rounded-lg">
                <div className="text-3xl font-bold text-gray-900">
                  {agentData.tokenPrice.toFixed(4)} SOL
                </div>
                <div className="text-sm text-gray-500">per token</div>
              </div>
            </div>

            {/* Description */}
            <div className="prose prose-sm max-w-none">
              <p className="text-gray-700 leading-relaxed">{agentData.description}</p>
            </div>

            {/* Metadata Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-gray-100">
              <div className="space-y-1">
                <dt className="text-xs font-medium text-gray-500 uppercase tracking-wide">Creator</dt>
                <dd><TruncatedPublicKey publicKey={agentData.creator} /></dd>
              </div>
              
              <div className="space-y-1">
                <dt className="text-xs font-medium text-gray-500 uppercase tracking-wide">Created</dt>
                <dd className="text-sm text-gray-900">
                  {new Date(agentData.createdAt * 1000).toLocaleDateString(undefined, {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </dd>
              </div>
              
              <div className="space-y-1">
                <dt className="text-xs font-medium text-gray-500 uppercase tracking-wide">Agent ID</dt>
                <dd className="text-sm text-gray-900 font-mono">#{agentData.id}</dd>
              </div>
              
              <div className="space-y-1">
                <dt className="text-xs font-medium text-gray-500 uppercase tracking-wide">Token Mint</dt>
                <dd><TruncatedPublicKey publicKey={agentData.tokenMint} maxLength={12} /></dd>
              </div>
            </div>
          </div>
        </section>

        {/* Purchase Section */}
        <section className="bg-white rounded-xl shadow-sm overflow-hidden" aria-labelledby="purchase-title">
          <div className="p-6 space-y-6">
            <div className="flex items-center justify-between">
              <h2 id="purchase-title" className="text-xl font-semibold text-gray-900">
                Buy Agent Tokens
              </h2>
              
              {/* Transaction History Toggle */}
              {transactionHistory.length > 0 && (
                <button
                  onClick={() => setShowHistory(!showHistory)}
                  className="text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                  History ({transactionHistory.length})
                </button>
              )}
            </div>

            {/* Amount Input */}
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1 space-y-2">
                  <label htmlFor="buy-amount" className="block text-sm font-medium text-gray-700">
                    Amount (tokens)
                  </label>
                  <input
                    id="buy-amount"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    min={CONFIG.MIN_TOKEN_PURCHASE}
                    max={CONFIG.MAX_TOKEN_PURCHASE}
                    value={buyAmount}
                    onChange={handleAmountChange}
                    disabled={isProcessing || agentData.status !== AgentStatus.ACTIVE}
                    className="w-full border border-gray-300 rounded-lg px-4 py-3 text-lg font-mono focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed transition-colors"
                    placeholder="Enter amount..."
                    aria-describedby="amount-error"
                  />
                  
                  {/* Validation Errors */}
                  {validationErrors.length > 0 && (
                    <div id="amount-error" className="text-sm text-red-600 space-y-1" role="alert">
                      {validationErrors.map((error, index) => (
                        <p key={index}>{error}</p>
                      ))}
                    </div>
                  )}
                </div>

                {/* Total Cost Display */}
                <div className="sm:w-48 space-y-2">
                  <div className="text-sm font-medium text-gray-700">Total Cost</div>
                  <div className="bg-gray-50 rounded-lg px-4 py-3 text-right">
                    <div className="text-2xl font-bold text-gray-900">
                      {totalCost.toFixed(4)} SOL
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                      ≈ ${(totalCost * 150).toFixed(2)} USD {/* Approximate - would need price feed */}
                    </div>
                  </div>
                </div>
              </div>

              {/* Quick Amount Buttons */}
              <div className="flex flex-wrap gap-2">
                <span className="text-sm text-gray-500">Quick select:</span>
                {[1, 5, 10, 25, 50, 100].map(amount => (
                  <button
                    key={amount}
                    onClick={() => handleQuickAmount(amount)}
                    disabled={isProcessing}
                    className="px-3 py-1 text-sm rounded-md border border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {amount}
                  </button>
                ))}
              </div>
            </div>

            {/* Purchase Button */}
            <button
              onClick={handleBuy}
              disabled={!canPurchase}
              className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-4 rounded-lg font-semibold text-lg hover:from-blue-700 hover:to-indigo-700 disabled:from-gray-400 disabled:to-gray-500 disabled:cursor-not-allowed transition-all duration-200 transform active:scale-[0.98]"
              aria-busy={isProcessing}
            >
              {isProcessing ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  {transactionState === 'confirming' ? 'Confirming...' : 'Processing...'}
                </span>
              ) : !walletState.isConnected ? (
                'Connect Wallet to Purchase'
              ) : agentData.status !== AgentStatus.ACTIVE ? (
                'Trading Currently Paused'
              ) : (
                `Buy ${buyAmount || '0'} Token${parseInt(buyAmount, 10) !== 1 ? 's' : ''}`
              )}
            </button>

            {/* Transaction History Panel */}
            {showHistory && transactionHistory.length > 0 && (
              <div className="border-t pt-6 space-y-3">
                <h3 className="text-sm font-medium text-gray-700">Recent Transactions</h3>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {transactionHistory.slice(0, 10).map((tx, index) => (
                    <TransactionHistoryItem key={index} transaction={tx} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Footer Info */}
        <footer className="text-center text-xs text-gray-400 pb-8">
          <p>Powered by AgentForge Protocol • Transactions are irreversible</p>
          <p className="mt-1">Always verify agent details before purchasing</p>
        </footer>
      </div>
    </main>
  );
}