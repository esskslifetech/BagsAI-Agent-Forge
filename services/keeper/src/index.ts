import 'dotenv/config';
import { Connection, Keypair, PublicKey, SystemProgram, Transaction, VersionedTransaction } from '@solana/web3.js';
import { TOKEN_PROGRAM_ID } from '@solana/spl-token';
import { getAgentForgeProgram, findRegistryPda, findAgentSolVaultPda, findAgentVaultStatePda, findFeeVaultPda, DEFAULT_PROGRAM_ID, stringToBytes } from '@agent-forge/sdk';
import { AnchorProvider, BN } from '@coral-xyz/anchor';

// ======== MODULE 1: AUTO FEE CLAIMING ========
// Auto-claims creator fees when above threshold

const MIN_CLAIM_THRESHOLD_LAMPORTS = Number(getEnv('MIN_CLAIM_THRESHOLD_SOL', '0.1')) * 1e9; // 0.1 SOL default
const CREATOR_SHARE_PERCENT = Number(getEnv('CREATOR_SHARE_PERCENT', '70')); // 70% to creator

async function claimCreatorFees(
  program: any,
  agentPubkey: PublicKey,
  feeVaultPda: PublicKey,
  creator: PublicKey,
  keeperKeypair: Keypair,
  connection: Connection
): Promise<{ success: boolean; claimedAmount?: number; tx?: string; error?: string }> {
  try {
    // Fetch fee vault state
    const feeVault = await program.account.feeVault.fetch(feeVaultPda);
    const creatorShare = feeVault.creatorShareLamports as BN;
    
    // Check if above threshold
    if (creatorShare.lt(new BN(MIN_CLAIM_THRESHOLD_LAMPORTS))) {
      return { success: false, error: 'Below threshold' };
    }

    const [registryPda] = findRegistryPdaSync(DEFAULT_PROGRAM_ID);

    // Execute claim
    const tx = await program.methods
      .claimCreatorFees()
      .accounts({
        agent: agentPubkey,
        feeVault: feeVaultPda,
        registry: registryPda,
        creator: creator,
        keeper: keeperKeypair.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    const claimedLamports = creatorShare.toNumber();
    console.log(`✅ Claimed ${claimedLamports / 1e9} SOL creator fees for agent ${agentPubkey.toString().slice(0, 8)}`);
    
    return { success: true, claimedAmount: claimedLamports, tx };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

// ======== MODULE 2: TOKEN BUYBACK ========
// Swaps SOL for agent tokens via Jupiter

const BUYBACK_PERCENT = Number(getEnv('BUYBACK_PERCENT', '30')); // 30% of claimed SOL
const JUPITER_API_URL = 'https://quote-api.jup.ag/v6';

interface BuybackResult {
  success: boolean;
  solAmount?: number;
  tokenAmount?: number;
  tx?: string;
  error?: string;
}

async function executeBuyback(
  connection: Connection,
  keeperKeypair: Keypair,
  agentTokenMint: PublicKey,
  solAmountLamports: number
): Promise<BuybackResult> {
  try {
    const solAmount = solAmountLamports / 1e9;
    console.log(`🔄 Executing buyback: ${solAmount} SOL → ${agentTokenMint.toString().slice(0, 8)}...`);

    // Get Jupiter quote
    const quoteResponse = await fetch(
      `${JUPITER_API_URL}/quote?inputMint=So11111111111111111111111111111111111111112&outputMint=${agentTokenMint.toString()}&amount=${solAmountLamports}&slippageBps=50`
    );

    if (!quoteResponse.ok) {
      throw new Error(`Jupiter quote failed: ${quoteResponse.status}`);
    }

    const quoteData = await quoteResponse.json();
    
    // Check price impact
    const priceImpactPct = quoteData.priceImpactPct || 0;
    if (priceImpactPct > 5) {
      return { success: false, error: `Price impact too high: ${priceImpactPct}%` };
    }

    // Get swap transaction
    const swapResponse = await fetch(`${JUPITER_API_URL}/swap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quoteResponse: quoteData,
        userPublicKey: keeperKeypair.publicKey.toString(),
        wrapAndUnwrapSol: true,
      }),
    });

    if (!swapResponse.ok) {
      throw new Error(`Jupiter swap failed: ${swapResponse.status}`);
    }

    const { swapTransaction } = await swapResponse.json();

    // Deserialize and sign
    const transaction = VersionedTransaction.deserialize(Buffer.from(swapTransaction, 'base64'));
    transaction.sign([keeperKeypair]);

    // Send transaction
    const signature = await connection.sendTransaction(transaction, {
      skipPreflight: false,
      maxRetries: 3,
    });

    await connection.confirmTransaction(signature, 'confirmed');

    const tokenAmount = Number(quoteData.outAmount) / 1e6; // Assuming 6 decimals
    console.log(`✅ Buyback complete: ${solAmount} SOL → ${tokenAmount} tokens (TX: ${signature.slice(0, 16)}...)`);

    return {
      success: true,
      solAmount,
      tokenAmount,
      tx: signature,
    };
  } catch (e: any) {
    console.error('❌ Buyback failed:', e.message);
    return { success: false, error: e.message };
  }
}

// ======== MODULE 3: HOLDER REWARDS ========
// Distributes SOL to top token holders

const REWARD_PERCENT = Number(getEnv('REWARD_PERCENT', '20')); // 20% of claimed SOL
const TOP_HOLDERS_COUNT = Number(getEnv('TOP_HOLDERS_COUNT', '25'));
const MIN_REWARD_LAMPORTS = 0.001 * 1e9; // 0.001 SOL minimum per holder

interface HolderInfo {
  address: string;
  balance: number;
  percentage: number;
}

async function getTopHolders(
  connection: Connection,
  tokenMint: PublicKey,
  count: number
): Promise<HolderInfo[]> {
  try {
    // Get all token accounts for this mint
    const accounts = await connection.getProgramAccounts(TOKEN_PROGRAM_ID, {
      filters: [
        { dataSize: 165 },
        { memcmp: { offset: 0, bytes: tokenMint.toString() } },
      ],
    });

    // Parse balances
    const holders = accounts
      .map(({ account }) => {
        const data = account.data;
        const balance = data.readBigUInt64LE(64);
        const owner = new PublicKey(data.slice(32, 64));
        return {
          address: owner.toString(),
          balance: Number(balance),
        };
      })
      .filter(h => h.balance > 0 && h.address !== '11111111111111111111111111111111')
      .sort((a, b) => b.balance - a.balance)
      .slice(0, count);

    const totalSupply = holders.reduce((sum, h) => sum + h.balance, 0);
    
    return holders.map(h => ({
      address: h.address,
      balance: h.balance,
      percentage: (h.balance / totalSupply) * 100,
    }));
  } catch (e) {
    console.error('Failed to fetch holders:', e);
    return [];
  }
}

async function distributeHolderRewards(
  connection: Connection,
  keeperKeypair: Keypair,
  tokenMint: PublicKey,
  totalRewardLamports: number
): Promise<{ success: boolean; distributed?: number; holdersRewarded?: number; txs?: string[]; error?: string }> {
  try {
    const holders = await getTopHolders(connection, tokenMint, TOP_HOLDERS_COUNT);
    
    if (holders.length === 0) {
      return { success: false, error: 'No holders found' };
    }

    console.log(`💰 Distributing ${totalRewardLamports / 1e9} SOL to ${holders.length} top holders...`);

    const txs: string[] = [];
    let distributed = 0;
    let holdersRewarded = 0;

    // Calculate proportional rewards
    const totalSupply = holders.reduce((sum, h) => sum + h.balance, 0);

    for (const holder of holders) {
      const rewardLamports = Math.floor((holder.balance / totalSupply) * totalRewardLamports);
      
      if (rewardLamports < MIN_REWARD_LAMPORTS) continue;

      try {
        const tx = new Transaction().add(
          SystemProgram.transfer({
            fromPubkey: keeperKeypair.publicKey,
            toPubkey: new PublicKey(holder.address),
            lamports: rewardLamports,
          })
        );

        const signature = await connection.sendTransaction(tx, [keeperKeypair]);
        await connection.confirmTransaction(signature, 'confirmed');
        
        txs.push(signature);
        distributed += rewardLamports;
        holdersRewarded++;
        
        console.log(`  → ${holder.address.slice(0, 8)}...: ${rewardLamports / 1e9} SOL (${holder.percentage.toFixed(2)}%)`);
      } catch (e) {
        console.error(`  → Failed to reward ${holder.address.slice(0, 8)}:`, e);
      }
    }

    console.log(`✅ Distributed ${distributed / 1e9} SOL to ${holdersRewarded} holders`);
    
    return {
      success: true,
      distributed,
      holdersRewarded,
      txs,
    };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

// ======== MODULE 4: ANALYTICS ========
// Tracks key metrics for reporting

interface AgentMetrics {
  agent: string;
  agentType: string;
  totalFeesClaimed: number;
  totalBuybackVolume: number;
  totalRewardsDistributed: number;
  holderCount: number;
  tokenPrice: number;
  lastUpdated: string;
}

async function generateAgentAnalytics(
  connection: Connection,
  program: any,
  agentPubkey: PublicKey
): Promise<AgentMetrics | null> {
  try {
    const agent = await program.account.agent.fetch(agentPubkey);
    const tokenMint = agent.tokenMint as PublicKey;
    
    // Get holders
    const holders = await getTopHolders(connection, tokenMint, 1000);
    
    // Get token accounts to estimate price (simplified)
    // In production, you'd query DEX price
    
    return {
      agent: agentPubkey.toString(),
      agentType: Object.keys(agent.agentType).find(k => (agent.agentType as any)[k]) || 'unknown',
      totalFeesClaimed: 0, // Would track from events
      totalBuybackVolume: 0, // Would track from events
      totalRewardsDistributed: 0, // Would track from events
      holderCount: holders.length,
      tokenPrice: agent.tokenPriceLamports.toNumber() / 1e9,
      lastUpdated: new Date().toISOString(),
    };
  } catch (e) {
    return null;
  }
}

// Helper for sync PDA derivation
function findRegistryPdaSync(programId: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync([Buffer.from('agent_registry')], programId);
}

function getEnv(name: string, fallback?: string) {
  const v = process.env[name] ?? fallback;
  if (v === undefined) throw new Error(`Missing env var: ${name}`);
  return v;
}

// ======== CREATOR GROWTH FLYWHEEL ========
// Executes claim → buyback → rewards for each agent

async function executeCreatorGrowthFlywheel(
  connection: Connection,
  program: any,
  agentPubkey: PublicKey,
  agent: any,
  keeperKeypair: Keypair
): Promise<void> {
  console.log(`\n🚀 Starting growth flywheel for agent ${agentPubkey.toString().slice(0, 8)}...`);

  const [feeVaultPda] = await findFeeVaultPda(agentPubkey, DEFAULT_PROGRAM_ID);

  // 1. CLAIM FEES
  const claimResult = await claimCreatorFees(
    program,
    agentPubkey,
    feeVaultPda,
    agent.creator as PublicKey,
    keeperKeypair,
    connection
  );

  if (!claimResult.success || !claimResult.claimedAmount) {
    console.log(`  ⏭️  Skipping flywheel: ${claimResult.error || 'No fees to claim'}`);
    return;
  }

  const claimedSol = claimResult.claimedAmount / 1e9;
  console.log(`  💵 Claimed: ${claimedSol} SOL`);

  // 2. BUYBACK (30% of claimed)
  const buybackAmount = Math.floor(claimResult.claimedAmount * (BUYBACK_PERCENT / 100));
  const tokenMint = agent.tokenMint as PublicKey;
  
  const buybackResult = await executeBuyback(
    connection,
    keeperKeypair,
    tokenMint,
    buybackAmount
  );

  if (buybackResult.success) {
    console.log(`  🔄 Buyback: ${buybackResult.solAmount} SOL → ${buybackResult.tokenAmount} tokens`);
  } else {
    console.log(`  ⚠️  Buyback skipped: ${buybackResult.error}`);
  }

  // 3. HOLDER REWARDS (20% of claimed)
  const rewardAmount = Math.floor(claimResult.claimedAmount * (REWARD_PERCENT / 100));
  
  const rewardResult = await distributeHolderRewards(
    connection,
    keeperKeypair,
    tokenMint,
    rewardAmount
  );

  if (rewardResult.success) {
    console.log(`  🎁 Rewards: ${rewardResult.distributed! / 1e9} SOL to ${rewardResult.holdersRewarded} holders`);
  } else {
    console.log(`  ⚠️  Rewards skipped: ${rewardResult.error}`);
  }

  // 4. ANALYTICS
  const analytics = await generateAgentAnalytics(connection, program, agentPubkey);
  if (analytics) {
    console.log(`  📊 Holders: ${analytics.holderCount} | Token Price: ${analytics.tokenPrice} SOL`);
  }

  console.log(`  ✅ Flywheel complete for agent ${agentPubkey.toString().slice(0, 8)}\n`);
}

// Simple rule-based strategy for liquidity agents
function shouldExecuteLiquidityAction(agent: any, vault: any): { shouldAct: boolean; actionType?: number[]; amount?: BN; destination?: PublicKey } {
  // Check daily limits
  if (vault.actionsToday >= agent.riskLimits.maxActionsPerDay) {
    return { shouldAct: false };
  }

  // Simple strategy: 20% chance to act each check (for demo)
  if (Math.random() > 0.8) {
    const amount = Math.min(
      agent.riskLimits.maxSpendPerActionLamports.toNumber(),
      vault.balanceLamports.toNumber() / 10 // Max 10% of vault per action
    );
    
    return {
      shouldAct: true,
      actionType: stringToBytes('swap', 32),
      amount: new BN(Math.max(amount, 1000000)), // Min 0.001 SOL
      destination: new PublicKey('JUP6LkbZbjS1jKKwavdQ5CCXRPDmnFq5bJ8yVsRjQJL'), // Jupiter placeholder
    };
  }

  return { shouldAct: false };
}

// Promotion agent: mock social media monitoring
function shouldExecutePromotionAction(agent: any, vault: any): { shouldAct: boolean; actionType?: number[]; amount?: BN; destination?: PublicKey } {
  if (vault.actionsToday >= agent.riskLimits.maxActionsPerDay) {
    return { shouldAct: false };
  }

  // Mock: 10% chance to post
  if (Math.random() > 0.9) {
    return {
      shouldAct: true,
      actionType: stringToBytes('social_post', 32),
      amount: new BN(0),
      destination: agent.creator,
    };
  }

  return { shouldAct: false };
}

async function main() {
  const rpcUrl = getEnv('SOLANA_RPC_URL', 'https://api.devnet.solana.com');
  const intervalSeconds = Number(getEnv('CHECK_INTERVAL_SECONDS', '30'));
  const keeperKeypairBase64 = process.env.KEEPER_KEYPAIR;

  const connection = new Connection(rpcUrl, 'confirmed');
  const version = await connection.getVersion();
  console.log('Keeper connected:', rpcUrl, version);

  // Load keeper keypair if provided
  let keeperKeypair: Keypair | undefined;
  if (keeperKeypairBase64) {
    try {
      const secretKey = Buffer.from(keeperKeypairBase64, 'base64');
      keeperKeypair = Keypair.fromSecretKey(secretKey);
      console.log('Keeper keypair loaded:', keeperKeypair.publicKey.toString());
    } catch (e) {
      console.error('Failed to load keeper keypair:', e);
    }
  } else {
    console.log('No keeper keypair provided. Running in read-only mode (no transactions will be submitted).');
    console.log('Set KEEPER_KEYPAIR env var with base64-encoded secret key to enable transactions.');
  }

  console.log(`Starting keeper loop (checking every ${intervalSeconds}s)...`);

  setInterval(async () => {
    try {
      let provider;
      if (keeperKeypair) {
        provider = new AnchorProvider(connection, {
          publicKey: keeperKeypair.publicKey,
          signTransaction: async (tx: any) => {
            tx.partialSign(keeperKeypair);
            return tx;
          },
          signAllTransactions: async (txs: any[]) => {
            txs.forEach((tx: any) => tx.partialSign(keeperKeypair));
            return txs;
          },
        } as any, { commitment: 'confirmed' });
      } else {
        provider = { connection } as any;
      }
      
      const program = getAgentForgeProgram(provider);
      const [registryPda] = await findRegistryPda(DEFAULT_PROGRAM_ID);
      
      // Fetch all agents
      const agents = await program.account.agent.all();
      console.log(`Checking ${agents.length} agents...`);

      for (const { publicKey, account: rawAccount } of agents) {
        const account = rawAccount as any;
        // Only process active agents
        if (!account.status?.active) continue;

        // ===== CREATOR GROWTH FLYWHEEL =====
        if (keeperKeypair) {
          await executeCreatorGrowthFlywheel(connection, program, publicKey, account, keeperKeypair);
        }

        // Fetch vault state for action execution
        const [vaultPda] = await findAgentVaultStatePda(publicKey, DEFAULT_PROGRAM_ID);
        const vault = await program.account.agentVault.fetch(vaultPda);

        // Determine action based on agent type
        let decision;
        if (account.agentType.liquidity) {
          decision = shouldExecuteLiquidityAction(account, vault);
        } else if (account.agentType.promotion) {
          decision = shouldExecutePromotionAction(account, vault);
        }

        if (decision?.shouldAct && keeperKeypair) {
          console.log(`Executing action for agent ${publicKey.toString().slice(0, 8)}...`);
          
          const [feeVaultPda] = await findFeeVaultPda(publicKey, DEFAULT_PROGRAM_ID);
          const [agentSolVaultPda] = await findAgentSolVaultPda(publicKey, DEFAULT_PROGRAM_ID);
          
          const actionData = {
            actionType: decision.actionType,
            amountLamports: decision.amount,
            venue: decision.destination,
            targetToken: PublicKey.default,
          };
          
          const intentHash = new Uint8Array(32);
          crypto.getRandomValues(intentHash);
          
          try {
            const tx = await program.methods
              .executeAction(actionData, Array.from(intentHash))
              .accounts({
                agent: publicKey,
                agentVaultState: vaultPda,
                agentSolVault: agentSolVaultPda,
                feeVault: feeVaultPda,
                registry: registryPda,
                destination: decision.destination,
                keeper: keeperKeypair.publicKey,
                systemProgram: SystemProgram.programId,
              })
              .rpc();
            
            console.log(`Action executed! TX: ${tx}`);
          } catch (e) {
            console.error('Failed to execute action:', e);
          }
        } else if (decision?.shouldAct && !keeperKeypair) {
          console.log(`[READ-ONLY] Would execute action for agent ${publicKey.toString().slice(0, 8)}:`, {
            actionType: decision.actionType,
            amount: decision.amount?.toString(),
          });
        }
      }
    } catch (error) {
      console.error('Error in keeper loop:', error);
    }
  }, intervalSeconds * 1000);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
