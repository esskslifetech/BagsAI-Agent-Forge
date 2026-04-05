'use client';

import { useState, useEffect } from 'react';
import { useWallet, useConnection } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import { motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { 
  getAgentForgeProgram, 
  findRegistryPda, 
  findAgentPda, 
  findAgentTokenMintPda, 
  findAgentSolVaultPda, 
  findAgentVaultStatePda, 
  findFeeVaultPda, 
  DEFAULT_PROGRAM_ID,
  stringToBytes 
} from '@agent-forge/sdk';
import { getAssociatedTokenAddress, TOKEN_PROGRAM_ID, ASSOCIATED_TOKEN_PROGRAM_ID } from '@solana/spl-token';
import { PublicKey, SystemProgram, SYSVAR_RENT_PUBKEY } from '@solana/web3.js';
import { BN } from '@coral-xyz/anchor';

function WalletButton() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted ? <WalletMultiButton /> : <div className="h-10 w-32 bg-gray-200 rounded animate-pulse" />;
}

export default function CreatePage() {
  const wallet = useWallet();
  const { connection } = useConnection();
  const router = useRouter();
  const [isCreating, setIsCreating] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    agentType: 'liquidity',
    initialDeposit: '0.1',
    tokenSupply: '1000',
    tokenPrice: '0.01',
    deployFee: '0.05',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wallet.connected || !wallet.publicKey) {
      alert('Please connect your wallet');
      return;
    }

    setIsCreating(true);
    try {
      const provider = {
        connection,
        publicKey: wallet.publicKey,
        signTransaction: wallet.signTransaction!,
        signAllTransactions: wallet.signAllTransactions!,
      };
      
      const program = getAgentForgeProgram(provider as any);
      
      const [registryPda] = await findRegistryPda(DEFAULT_PROGRAM_ID);
      const registry = await program.account.agentRegistry.fetch(registryPda);
      const agentId = (registry.totalAgents as any).toNumber();
      
      const [agentPda] = await findAgentPda(wallet.publicKey, agentId, DEFAULT_PROGRAM_ID);
      const [agentTokenMintPda] = await findAgentTokenMintPda(agentPda, DEFAULT_PROGRAM_ID);
      const [agentSolVaultPda] = await findAgentSolVaultPda(agentPda, DEFAULT_PROGRAM_ID);
      const [agentVaultStatePda] = await findAgentVaultStatePda(agentPda, DEFAULT_PROGRAM_ID);
      const [feeVaultPda] = await findFeeVaultPda(agentPda, DEFAULT_PROGRAM_ID);
      
      const creatorTokenAccount = await getAssociatedTokenAddress(agentTokenMintPda, wallet.publicKey);
      
      const initialDepositLamports = new BN(parseFloat(formData.initialDeposit) * 1e9);
      const tokenSupply = new BN(formData.tokenSupply);
      const tokenPriceLamports = new BN(parseFloat(formData.tokenPrice) * 1e9);
      const deployFeeLamports = new BN(parseFloat(formData.deployFee) * 1e9);
      
      await program.methods
        .createAgent(
          formData.agentType === 'liquidity' ? { liquidity: {} } : { promotion: {} },
          Array(32).fill(0),
          stringToBytes(formData.name, 64),
          stringToBytes(formData.description, 256),
          initialDepositLamports,
          tokenSupply,
          tokenPriceLamports,
          deployFeeLamports
        )
        .accounts({
          registry: registryPda,
          agent: agentPda,
          agentTokenMint: agentTokenMintPda,
          creatorAgentTokenAta: creatorTokenAccount,
          agentVaultState: agentVaultStatePda,
          agentSolVault: agentSolVaultPda,
          feeVault: feeVaultPda,
          creator: wallet.publicKey,
          systemProgram: SystemProgram.programId,
          tokenProgram: TOKEN_PROGRAM_ID,
          associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
          rent: SYSVAR_RENT_PUBKEY,
        })
        .rpc();

      alert('Agent created successfully!');
      router.push('/market');
    } catch (error) {
      console.error('Error creating agent:', error);
      alert('Failed to create agent: ' + (error as Error).message);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <main className="min-h-screen p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto bg-gradient-to-br from-indigo-50/50 via-white to-purple-50/50">
      <motion.header 
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4"
      >
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
            Create Agent
          </h1>
          <p className="text-sm text-gray-500 mt-1">Deploy your AI agent with tokenized economics</p>
        </div>
        <WalletButton />
      </motion.header>

      <motion.form 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        onSubmit={handleSubmit} 
        className="space-y-5 bg-white p-4 sm:p-6 rounded-xl shadow-lg shadow-gray-100 border border-gray-100"
      >
        <div>
          <label className="block text-sm font-medium mb-1">Agent Name</label>
          <input
            type="text"
            value={formData.name}
            onChange={(e) => setFormData({...formData, name: e.target.value})}
            className="w-full border rounded px-3 py-2"
            maxLength={64}
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Description</label>
          <textarea
            value={formData.description}
            onChange={(e) => setFormData({...formData, description: e.target.value})}
            className="w-full border rounded px-3 py-2"
            maxLength={256}
            rows={3}
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Agent Type</label>
          <select
            value={formData.agentType}
            onChange={(e) => setFormData({...formData, agentType: e.target.value})}
            className="w-full border rounded px-3 py-2"
          >
            <option value="liquidity">Liquidity Agent</option>
            <option value="promotion">Promotion Agent</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Initial Deposit (SOL)</label>
            <input
              type="number"
              step="0.01"
              min="0.1"
              value={formData.initialDeposit}
              onChange={(e) => setFormData({...formData, initialDeposit: e.target.value})}
              className="w-full border rounded px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Token Supply</label>
            <input
              type="number"
              min="100"
              value={formData.tokenSupply}
              onChange={(e) => setFormData({...formData, tokenSupply: e.target.value})}
              className="w-full border rounded px-3 py-2"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Token Price (SOL)</label>
            <input
              type="number"
              step="0.001"
              min="0.001"
              value={formData.tokenPrice}
              onChange={(e) => setFormData({...formData, tokenPrice: e.target.value})}
              className="w-full border rounded px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Deploy Fee (SOL)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={formData.deployFee}
              onChange={(e) => setFormData({...formData, deployFee: e.target.value})}
              className="w-full border rounded px-3 py-2"
            />
          </div>
        </div>

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          type="submit"
          disabled={isCreating || !wallet.connected}
          className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white py-3 rounded-xl font-semibold shadow-lg shadow-indigo-500/25 hover:shadow-xl transition-all disabled:bg-gray-400 disabled:shadow-none"
        >
          {isCreating ? 'Creating...' : 'Create Agent'}
        </motion.button>
      </motion.form>
    </main>
  );
}
