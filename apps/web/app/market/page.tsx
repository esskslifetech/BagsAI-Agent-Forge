'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useConnection } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import { motion } from 'framer-motion';
import { Plus, ExternalLink, Users, Coins } from 'lucide-react';
import { getAgentForgeProgram, findRegistryPda, DEFAULT_PROGRAM_ID, bytesToString } from '@agent-forge/sdk';
import { PublicKey } from '@solana/web3.js';

function WalletButton() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted ? <WalletMultiButton /> : <div className="h-10 w-32 bg-gray-200 rounded animate-pulse" />;
}

interface AgentListing {
  pubkey: string;
  id: number;
  name: string;
  description: string;
  agentType: string;
  tokenPrice: number;
  creator: string;
}

export default function MarketPage() {
  const { connection } = useConnection();
  const [agents, setAgents] = useState<AgentListing[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchAgents() {
      try {
        const provider = { connection } as any;
        const program = getAgentForgeProgram(provider);
        const [registryPda] = await findRegistryPda(DEFAULT_PROGRAM_ID);
        
        // Fetch all agent accounts
        const agentAccounts = await program.account.agent.all();
        
        const listings = agentAccounts.map(({ publicKey, account }: { publicKey: PublicKey; account: any }) => ({
          pubkey: publicKey.toString(),
          id: account.id.toNumber(),
          name: bytesToString(account.name),
          description: bytesToString(account.description).slice(0, 100) + '...',
          agentType: account.agentType.liquidity ? 'Liquidity' : 'Promotion',
          tokenPrice: account.tokenPriceLamports.toNumber() / 1e9,
          creator: account.creator.toString().slice(0, 8) + '...',
        }));
        
        setAgents(listings);
      } catch (error) {
        console.error('Error fetching agents:', error);
      } finally {
        setLoading(false);
      }
    }
    
    fetchAgents();
  }, [connection]);

  return (
    <main className="p-8 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-bold">Agent Marketplace</h1>
        <div className="flex gap-4">
          <Link href="/create" className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">
            Create Agent
          </Link>
          <WalletMultiButton />
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12">Loading agents...</div>
      ) : agents.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-500 mb-4">No agents found. Be the first to create one!</p>
          <Link href="/create" className="text-blue-600 underline">
            Create your agent
          </Link>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {agents.map((agent) => (
            <div key={agent.pubkey} className="border rounded-lg p-6 hover:shadow-lg transition">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-lg font-semibold">{agent.name}</h3>
                  <span className={`inline-block px-2 py-1 text-xs rounded ${
                    agent.agentType === 'Liquidity' 
                      ? 'bg-blue-100 text-blue-800' 
                      : 'bg-green-100 text-green-800'
                  }`}>
                    {agent.agentType}
                  </span>
                </div>
              </div>
              
              <p className="text-sm text-gray-600 mb-4 line-clamp-2">{agent.description}</p>
              
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Price:</span>
                  <span className="font-medium">{agent.tokenPrice} SOL / token</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Creator:</span>
                  <span>{agent.creator}</span>
                </div>
              </div>
              
              <Link 
                href={`/agent/${agent.pubkey}`}
                className="mt-4 block w-full text-center bg-gray-100 hover:bg-gray-200 py-2 rounded"
              >
                View Details
              </Link>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
