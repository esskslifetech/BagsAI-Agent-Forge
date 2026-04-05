'use client';

import { useEffect, useState } from 'react';
import { useWallet, useConnection } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import Link from 'next/link';
import { PublicKey, SystemProgram } from '@solana/web3.js';
import { getAssociatedTokenAddress, TOKEN_PROGRAM_ID, ASSOCIATED_TOKEN_PROGRAM_ID } from '@solana/spl-token';
import { BN } from '@coral-xyz/anchor';
import { getAgentForgeProgram, bytesToString, DEFAULT_PROGRAM_ID } from '@agent-forge/sdk';

function WalletButton() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted ? <WalletMultiButton /> : <div className="h-10 w-32 bg-gray-200 rounded animate-pulse" />;
}

interface AgentDetails {
  id: number;
  creator: string;
  name: string;
  description: string;
  agentType: string;
  status: string;
  tokenPrice: number;
  tokenMint: string;
  solVault: string;
  createdAt: number;
}

export default function AgentDetailPage({ params }: { params: { id: string } }) {
  const wallet = useWallet();
  const { connection } = useConnection();
  const [agent, setAgent] = useState<AgentDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [buyAmount, setBuyAmount] = useState('1');
  const [isBuying, setIsBuying] = useState(false);

  useEffect(() => {
    async function fetchAgent() {
      try {
        const provider = { connection } as any;
        const program = getAgentForgeProgram(provider);
        const agentPubkey = new PublicKey(params.id);
        
        const account: any = await program.account.agent.fetch(agentPubkey);
        
        setAgent({
          id: account.id.toNumber(),
          creator: account.creator.toString(),
          name: bytesToString(account.name),
          description: bytesToString(account.description),
          agentType: account.agentType.liquidity ? 'Liquidity' : 'Promotion',
          status: account.status.active ? 'Active' : 'Paused',
          tokenPrice: account.tokenPriceLamports.toNumber() / 1e9,
          tokenMint: account.tokenMint.toString(),
          solVault: account.solVault.toString(),
          createdAt: account.createdAt.toNumber(),
        });
      } catch (error) {
        console.error('Error fetching agent:', error);
      } finally {
        setLoading(false);
      }
    }
    
    fetchAgent();
  }, [connection, params.id]);

  const handleBuy = async () => {
    if (!wallet.connected || !wallet.publicKey || !agent) {
      alert('Please connect your wallet');
      return;
    }

    setIsBuying(true);
    try {
      const provider = {
        connection,
        publicKey: wallet.publicKey,
        signTransaction: wallet.signTransaction!,
        signAllTransactions: wallet.signAllTransactions!,
      };
      
      const program = getAgentForgeProgram(provider as any);
      const agentPubkey = new PublicKey(params.id);
      const tokenMint = new PublicKey(agent.tokenMint);
      const creator = new PublicKey(agent.creator);
      
      const creatorTokenAccount = await getAssociatedTokenAddress(tokenMint, creator);
      const buyerTokenAccount = await getAssociatedTokenAddress(tokenMint, wallet.publicKey);
      
      await program.methods
        .buyPrimaryTokens(new BN(buyAmount))
        .accounts({
          agent: agentPubkey,
          agentTokenMint: tokenMint,
          creatorAgentTokenAta: creatorTokenAccount,
          buyer: wallet.publicKey,
          buyerAgentTokenAta: buyerTokenAccount,
          creatorSolAccount: creator,
          systemProgram: SystemProgram.programId,
          tokenProgram: TOKEN_PROGRAM_ID,
          associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        })
        .rpc();

      alert(`Successfully purchased ${buyAmount} tokens!`);
    } catch (error) {
      console.error('Error buying tokens:', error);
      alert('Failed to buy tokens: ' + (error as Error).message);
    } finally {
      setIsBuying(false);
    }
  };

  if (loading) {
    return (
      <main className="p-8 max-w-4xl mx-auto">
        <div className="text-center py-12">Loading agent details...</div>
      </main>
    );
  }

  if (!agent) {
    return (
      <main className="p-8 max-w-4xl mx-auto">
        <div className="text-center py-12 text-red-600">Agent not found</div>
      </main>
    );
  }

  return (
    <main className="p-8 max-w-4xl mx-auto">
      <header className="flex justify-between items-center mb-8">
        <Link href="/market" className="text-blue-600 hover:underline">
          ← Back to Marketplace
        </Link>
        <WalletMultiButton />
      </header>

      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <div className="flex justify-between items-start mb-4">
          <div>
            <h1 className="text-2xl font-bold">{agent.name}</h1>
            <div className="flex gap-2 mt-2">
              <span className={`px-2 py-1 text-xs rounded ${
                agent.agentType === 'Liquidity' ? 'bg-blue-100 text-blue-800' : 'bg-green-100 text-green-800'
              }`}>
                {agent.agentType}
              </span>
              <span className={`px-2 py-1 text-xs rounded ${
                agent.status === 'Active' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
              }`}>
                {agent.status}
              </span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold">{agent.tokenPrice} SOL</div>
            <div className="text-sm text-gray-500">per token</div>
          </div>
        </div>

        <p className="text-gray-700 mb-4">{agent.description}</p>

        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-gray-500">Creator:</span>
            <span className="ml-2 font-mono">{agent.creator.slice(0, 16)}...</span>
          </div>
          <div>
            <span className="text-gray-500">Created:</span>
            <span className="ml-2">{new Date(agent.createdAt * 1000).toLocaleDateString()}</span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold mb-4">Buy Agent Tokens</h2>
        
        <div className="flex gap-4 items-end mb-4">
          <div className="flex-1">
            <label className="block text-sm font-medium mb-1">Amount</label>
            <input
              type="number"
              min="1"
              value={buyAmount}
              onChange={(e) => setBuyAmount(e.target.value)}
              className="w-full border rounded px-3 py-2"
            />
          </div>
          <div className="text-right">
            <div className="text-sm text-gray-500">Total Cost</div>
            <div className="font-semibold">{(parseInt(buyAmount) * agent.tokenPrice).toFixed(3)} SOL</div>
          </div>
        </div>

        <button
          onClick={handleBuy}
          disabled={isBuying || !wallet.connected}
          className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:bg-gray-400"
        >
          {isBuying ? 'Processing...' : 'Buy Tokens'}
        </button>
      </div>
    </main>
  );
}
