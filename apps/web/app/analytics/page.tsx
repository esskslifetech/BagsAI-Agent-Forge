'use client';

import { useEffect, useState } from 'react';
import { useConnection } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { 
  BarChart3, 
  TrendingUp, 
  Users, 
  Coins, 
  Activity,
  ArrowLeft,
  Wallet,
  Zap
} from 'lucide-react';
import { getAgentForgeProgram, findRegistryPda, DEFAULT_PROGRAM_ID, bytesToString } from '@agent-forge/sdk';
import { PublicKey } from '@solana/web3.js';
import { BN } from '@coral-xyz/anchor';

function WalletButton() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted ? <WalletMultiButton /> : <div className="h-10 w-32 bg-gray-200 rounded-lg animate-pulse" />;
}

interface AgentMetrics {
  pubkey: string;
  name: string;
  id: number;
  agentType: string;
  tokenPrice: number;
  holderCount: number;
  totalFees: number;
  status: string;
}

export default function Analytics() {
  const { connection } = useConnection();
  const [agents, setAgents] = useState<AgentMetrics[]>([]);
  const [totalVolume, setTotalVolume] = useState(0);
  const [totalHolders, setTotalHolders] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const provider = { connection } as any;
        const program = getAgentForgeProgram(provider, DEFAULT_PROGRAM_ID);
        const [registryPda] = await findRegistryPda(DEFAULT_PROGRAM_ID);
        
        const registry = await program.account.agentRegistry.fetch(registryPda);
        const allAgents: AgentMetrics[] = [];
        
        for (let i = 0; i < Math.min((registry.totalAgents as any).toNumber(), 100); i++) {
          try {
            const id = i;
            const creator = registry.authority as PublicKey;
            const [agentPda] = PublicKey.findProgramAddressSync(
              [Buffer.from('agent'), creator.toBuffer(), new BN(id).toArray('le', 8)],
              DEFAULT_PROGRAM_ID
            );
            
            const agent = await program.account.agent.fetch(agentPda) as any;
            const [feeVaultPda] = PublicKey.findProgramAddressSync(
              [Buffer.from('fee_vault'), agentPda.toBuffer()],
              DEFAULT_PROGRAM_ID
            );
            
            const feeVault = await program.account.feeVault.fetch(feeVaultPda) as any;
            
            allAgents.push({
              pubkey: agentPda.toString(),
              name: bytesToString(agent.name as number[]),
              id: (agent.id as any).toNumber(),
              agentType: Object.keys(agent.agentType as object).find(k => (agent.agentType as any)[k]) || 'Unknown',
              tokenPrice: (agent.tokenPriceLamports as any).toNumber() / 1e9,
              holderCount: 0,
              totalFees: ((feeVault.creatorShareLamports as any).toNumber() + 
                         (feeVault.holderShareLamports as any).toNumber() + 
                         (feeVault.protocolShareLamports as any).toNumber()) / 1e9,
              status: (agent.status as any).active ? 'Active' : 'Inactive',
            });
          } catch (e) {
            console.error('Error fetching agent:', e);
          }
        }
        
        setAgents(allAgents);
        setTotalVolume(allAgents.reduce((sum, a) => sum + a.totalFees, 0));
        setTotalHolders(allAgents.reduce((sum, a) => sum + a.holderCount, 0));
      } catch (e) {
        console.error('Error fetching analytics:', e);
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchData();
  }, [connection]);

  return (
    <main className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50">
      {/* Navigation */}
      <nav className="px-6 py-4 flex items-center justify-between backdrop-blur-md bg-white/70 sticky top-0 z-50 border-b border-gray-100">
        <div className="flex items-center gap-4">
          <Link href="/">
            <motion.div whileHover={{ x: -3 }} className="flex items-center gap-2 text-gray-600 hover:text-gray-900">
              <ArrowLeft className="w-5 h-5" />
              <span>Back</span>
            </motion.div>
          </Link>
          <div className="w-px h-6 bg-gray-300" />
          <div className="flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-indigo-600" />
            <span className="text-xl font-bold text-gray-900">Analytics Dashboard</span>
          </div>
        </div>
        <WalletButton />
      </nav>

      <div className="px-6 py-8 max-w-7xl mx-auto">
        {/* Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          {[
            { 
              icon: Activity, 
              label: 'Total Agents', 
              value: agents.length.toString(), 
              change: '+12%',
              color: 'from-blue-500 to-cyan-500'
            },
            { 
              icon: Coins, 
              label: 'Total Volume', 
              value: `${totalVolume.toFixed(2)} SOL`, 
              change: '+8.5%',
              color: 'from-purple-500 to-pink-500'
            },
            { 
              icon: Users, 
              label: 'Total Holders', 
              value: totalHolders.toString(), 
              change: '+23%',
              color: 'from-green-500 to-emerald-500'
            },
            { 
              icon: TrendingUp, 
              label: 'Active Agents', 
              value: agents.filter(a => a.status === 'Active').length.toString(), 
              change: '+5%',
              color: 'from-orange-500 to-red-500'
            },
          ].map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className="bg-white rounded-2xl p-6 shadow-lg shadow-gray-100 border border-gray-100"
            >
              <div className="flex items-center justify-between mb-4">
                <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${stat.color} flex items-center justify-center`}>
                  <stat.icon className="w-6 h-6 text-white" />
                </div>
                <span className="text-sm font-medium text-green-600 bg-green-50 px-2 py-1 rounded-full">
                  {stat.change}
                </span>
              </div>
              <div className="text-2xl font-bold text-gray-900">{stat.value}</div>
              <div className="text-sm text-gray-500">{stat.label}</div>
            </motion.div>
          ))}
        </div>

        {/* Agents Table */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-white rounded-2xl shadow-lg shadow-gray-100 border border-gray-100 overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">Agent Performance</h2>
            <div className="flex gap-2">
              <button className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">
                Export CSV
              </button>
            </div>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Agent</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Token Price</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Holders</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Total Fees</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
                      <div className="flex items-center justify-center gap-2">
                        <Zap className="w-5 h-5 animate-pulse" />
                        Loading analytics data...
                      </div>
                    </td>
                  </tr>
                ) : agents.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
                      No agents found. Create your first agent to see analytics.
                    </td>
                  </tr>
                ) : (
                  agents.map((agent) => (
                    <tr key={agent.pubkey} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4">
                        <div>
                          <div className="font-medium text-gray-900">{agent.name || `Agent #${agent.id}`}</div>
                          <div className="text-sm text-gray-500 font-mono">{agent.pubkey.slice(0, 8)}...</div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-2 py-1 text-xs font-medium bg-indigo-50 text-indigo-700 rounded-full">
                          {agent.agentType}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                          agent.status === 'Active' 
                            ? 'bg-green-50 text-green-700' 
                            : 'bg-gray-50 text-gray-700'
                        }`}>
                          {agent.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-medium text-gray-900">
                        {agent.tokenPrice.toFixed(6)} SOL
                      </td>
                      <td className="px-6 py-4 text-gray-600">
                        {agent.holderCount}
                      </td>
                      <td className="px-6 py-4">
                        <span className="font-medium text-green-600">
                          +{agent.totalFees.toFixed(3)} SOL
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </motion.div>
      </div>
    </main>
  );
}
