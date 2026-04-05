'use client';

import { useEffect, useState } from 'react';
import { useWallet, useConnection } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import Link from 'next/link';
import { PublicKey, SystemProgram } from '@solana/web3.js';
import { getAgentForgeProgram, findRegistryPda, findFeeVaultPda, findAgentSolVaultPda, DEFAULT_PROGRAM_ID, bytesToString } from '@agent-forge/sdk';

function WalletButton() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted ? <WalletMultiButton /> : <div className="h-10 w-32 bg-gray-200 rounded animate-pulse" />;
}

interface AgentWithFees {
  pubkey: string;
  name: string;
  creatorShare: number;
  protocolShare: number;
  isCreator: boolean;
}

export default function ClaimPage() {
  const wallet = useWallet();
  const { connection } = useConnection();
  const [agents, setAgents] = useState<AgentWithFees[]>([]);
  const [isProtocolAuthority, setIsProtocolAuthority] = useState(false);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState<string | null>(null);

  useEffect(() => {
    async function fetchData() {
      if (!wallet.publicKey) {
        setLoading(false);
        return;
      }

      try {
        const provider = { connection } as any;
        const program = getAgentForgeProgram(provider);
        
        const [registryPda] = await findRegistryPda(DEFAULT_PROGRAM_ID);
        const registry = await program.account.agentRegistry.fetch(registryPda);
        setIsProtocolAuthority(registry.authority.toString() === wallet.publicKey.toString());

        const agentAccounts = await program.account.agent.all();
        const agentsWithFees: AgentWithFees[] = [];

        for (const { publicKey, account } of agentAccounts) {
          const [feeVaultPda] = await findFeeVaultPda(publicKey, DEFAULT_PROGRAM_ID);
          
          try {
            const feeVault = await program.account.feeVault.fetch(feeVaultPda);
            const isCreator = account.creator.toString() === wallet.publicKey.toString();
            
            const creatorShare = feeVault.creatorShareLamports.toNumber() / 1e9;
            const protocolShare = feeVault.protocolShareLamports.toNumber() / 1e9;
            
            if ((isCreator && creatorShare > 0) || (isProtocolAuthority && protocolShare > 0)) {
              agentsWithFees.push({
                pubkey: publicKey.toString(),
                name: bytesToString(account.name),
                creatorShare,
                protocolShare,
                isCreator,
              });
            }
          } catch (e) {
            // Fee vault might not exist
          }
        }
        
        setAgents(agentsWithFees);
      } catch (error) {
        console.error('Error fetching fees:', error);
      } finally {
        setLoading(false);
      }
    }
    
    fetchData();
  }, [connection, wallet.publicKey, isProtocolAuthority]);

  const handleClaimCreator = async (agentPubkey: string) => {
    if (!wallet.connected || !wallet.publicKey) return;
    
    setClaiming(agentPubkey);
    try {
      const provider = {
        connection,
        publicKey: wallet.publicKey,
        signTransaction: wallet.signTransaction!,
        signAllTransactions: wallet.signAllTransactions!,
      };
      
      const program = getAgentForgeProgram(provider as any);
      const agentKey = new PublicKey(agentPubkey);
      const [feeVaultPda] = await findFeeVaultPda(agentKey, DEFAULT_PROGRAM_ID);
      const [agentSolVaultPda] = await findAgentSolVaultPda(agentKey, DEFAULT_PROGRAM_ID);
      const [registryPda] = await findRegistryPda(DEFAULT_PROGRAM_ID);
      
      await program.methods
        .claimCreatorFees()
        .accounts({
          agent: agentKey,
          feeVault: feeVaultPda,
          agentSolVault: agentSolVaultPda,
          claimant: wallet.publicKey,
          destination: wallet.publicKey,
          registry: registryPda,
          systemProgram: SystemProgram.programId,
        })
        .rpc();

      alert('Creator fees claimed successfully!');
      window.location.reload();
    } catch (error) {
      console.error('Error claiming fees:', error);
      alert('Failed to claim fees: ' + (error as Error).message);
    } finally {
      setClaiming(null);
    }
  };

  const handleClaimProtocol = async (agentPubkey: string) => {
    if (!wallet.connected || !wallet.publicKey) return;
    
    setClaiming(agentPubkey + '_protocol');
    try {
      const provider = {
        connection,
        publicKey: wallet.publicKey,
        signTransaction: wallet.signTransaction!,
        signAllTransactions: wallet.signAllTransactions!,
      };
      
      const program = getAgentForgeProgram(provider as any);
      const agentKey = new PublicKey(agentPubkey);
      const [feeVaultPda] = await findFeeVaultPda(agentKey, DEFAULT_PROGRAM_ID);
      const [agentSolVaultPda] = await findAgentSolVaultPda(agentKey, DEFAULT_PROGRAM_ID);
      const [registryPda] = await findRegistryPda(DEFAULT_PROGRAM_ID);
      
      await program.methods
        .claimProtocolFees()
        .accounts({
          agent: agentKey,
          feeVault: feeVaultPda,
          agentSolVault: agentSolVaultPda,
          claimant: wallet.publicKey,
          destination: wallet.publicKey,
          registry: registryPda,
          systemProgram: SystemProgram.programId,
        })
        .rpc();

      alert('Protocol fees claimed successfully!');
      window.location.reload();
    } catch (error) {
      console.error('Error claiming fees:', error);
      alert('Failed to claim fees: ' + (error as Error).message);
    } finally {
      setClaiming(null);
    }
  };

  return (
    <main className="p-8 max-w-4xl mx-auto">
      <header className="flex justify-between items-center mb-8">
        <div>
          <Link href="/market" className="text-blue-600 hover:underline text-sm">
            ← Back to Marketplace
          </Link>
          <h1 className="text-2xl font-bold mt-2">Claim Fees</h1>
        </div>
        <WalletMultiButton />
      </header>

      {!wallet.connected ? (
        <div className="text-center py-12">
          <p className="text-gray-600 mb-4">Connect your wallet to view claimable fees</p>
          <WalletMultiButton />
        </div>
      ) : loading ? (
        <div className="text-center py-12">Loading claimable fees...</div>
      ) : agents.length === 0 ? (
        <div className="text-center py-12 text-gray-600">
          <p>No claimable fees found.</p>
          <p className="text-sm mt-2">Fees are accumulated when agents execute actions.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {agents.map((agent) => (
            <div key={agent.pubkey} className="bg-white rounded-lg shadow p-6">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-lg font-semibold">{agent.name}</h3>
                  <p className="text-sm text-gray-500 font-mono">{agent.pubkey.slice(0, 16)}...</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-4">
                {agent.isCreator && agent.creatorShare > 0 && (
                  <div className="bg-blue-50 p-3 rounded">
                    <div className="text-sm text-blue-600">Creator Share</div>
                    <div className="text-xl font-bold">{agent.creatorShare.toFixed(4)} SOL</div>
                  </div>
                )}
                {isProtocolAuthority && agent.protocolShare > 0 && (
                  <div className="bg-purple-50 p-3 rounded">
                    <div className="text-sm text-purple-600">Protocol Share</div>
                    <div className="text-xl font-bold">{agent.protocolShare.toFixed(4)} SOL</div>
                  </div>
                )}
              </div>

              <div className="flex gap-3">
                {agent.isCreator && agent.creatorShare > 0 && (
                  <button
                    onClick={() => handleClaimCreator(agent.pubkey)}
                    disabled={claiming === agent.pubkey}
                    className="flex-1 bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:bg-gray-400"
                  >
                    {claiming === agent.pubkey ? 'Claiming...' : 'Claim Creator Fees'}
                  </button>
                )}
                {isProtocolAuthority && agent.protocolShare > 0 && (
                  <button
                    onClick={() => handleClaimProtocol(agent.pubkey)}
                    disabled={claiming === agent.pubkey + '_protocol'}
                    className="flex-1 bg-purple-600 text-white py-2 rounded hover:bg-purple-700 disabled:bg-gray-400"
                  >
                    {claiming === agent.pubkey + '_protocol' ? 'Claiming...' : 'Claim Protocol Fees'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
