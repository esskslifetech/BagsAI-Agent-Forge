import { Connection, PublicKey, Keypair } from '@solana/web3.js';
import { AnchorProvider, Program, Wallet, BN } from '@coral-xyz/anchor';
import { getAgentForgeProgram, findRegistryPda, DEFAULT_PROGRAM_ID } from '@agent-forge/sdk';
import * as fs from 'fs';
import * as path from 'path';

const RPC_URL = 'https://api.devnet.solana.com';

async function main() {
  // Load keypair from default location
  const keypairPath = path.join(process.env.HOME || '', '.config/solana/id.json');
  
  if (!fs.existsSync(keypairPath)) {
    console.error('❌ Keypair not found at:', keypairPath);
    console.log('Generate one with: solana-keygen new --outfile ~/.config/solana/id.json');
    process.exit(1);
  }

  const keypairData = JSON.parse(fs.readFileSync(keypairPath, 'utf-8'));
  const keypair = Keypair.fromSecretKey(Uint8Array.from(keypairData));
  
  console.log('🔑 Using wallet:', keypair.publicKey.toBase58());

  const connection = new Connection(RPC_URL, 'confirmed');
  
  // Check balance
  const balance = await connection.getBalance(keypair.publicKey);
  console.log('💰 Balance:', balance / 1e9, 'SOL');
  
  if (balance < 0.5 * 1e9) {
    console.log('⚠️  Low balance. Request airdrop with:');
    console.log('solana airdrop 2 --url devnet');
  }

  const wallet = new Wallet(keypair);
  const provider = new AnchorProvider(connection, wallet, { commitment: 'confirmed' });
  const program = getAgentForgeProgram(provider, DEFAULT_PROGRAM_ID);

  // Derive registry PDA
  const [registryPda] = await findRegistryPda(DEFAULT_PROGRAM_ID);
  console.log('📋 Registry PDA:', registryPda.toBase58());

  // Check if registry exists
  const accountInfo = await connection.getAccountInfo(registryPda);
  
  if (accountInfo) {
    console.log('✅ Registry already initialized!');
    try {
      const registry = await program.account.agentRegistry.fetch(registryPda);
      console.log('📊 Total agents:', (registry.totalAgents as any).toNumber());
    } catch (e) {
      console.log('⚠️  Could not fetch registry data');
    }
    return;
  }

  console.log('🚀 Initializing registry...');

  try {
    const tx = await program.methods
      .initializeRegistry()
      .accounts({
        registry: registryPda,
        authority: keypair.publicKey,
        systemProgram: PublicKey.default,
      })
      .signers([keypair])
      .rpc();

    console.log('✅ Registry initialized successfully!');
    console.log('📝 Transaction:', tx);
    console.log('🔗 Explorer: https://explorer.solana.com/tx/' + tx + '?cluster=devnet');
  } catch (error) {
    console.error('❌ Failed to initialize registry:', error);
    process.exit(1);
  }
}

main();
