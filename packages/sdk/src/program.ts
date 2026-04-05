import { Program, AnchorProvider, web3, BN, Idl } from '@coral-xyz/anchor';
import { PublicKey, SystemProgram, SYSVAR_RENT_PUBKEY } from '@solana/web3.js';
import { TOKEN_PROGRAM_ID, ASSOCIATED_TOKEN_PROGRAM_ID, getAssociatedTokenAddress } from '@solana/spl-token';
import idl from '../idl/agent_forge.json';

export const DEFAULT_PROGRAM_ID = new PublicKey('DG8mVr3oPweBuPhDQb2HBaULeF5Xzbw5HfpuTxWqUupR');

export type AgentForgeIdl = typeof idl;

export function getAgentForgeProgram(provider: AnchorProvider, programId = DEFAULT_PROGRAM_ID) {
  return new Program(idl as Idl, programId, provider);
}

// PDA derivation helpers
export async function findRegistryPda(programId: PublicKey): Promise<[PublicKey, number]> {
  return PublicKey.findProgramAddressSync([Buffer.from('agent_registry')], programId);
}

export async function findAgentPda(creator: PublicKey, agentId: number, programId: PublicKey): Promise<[PublicKey, number]> {
  const idBuffer = new BN(agentId).toArrayLike(Buffer, 'le', 8);
  return PublicKey.findProgramAddressSync([Buffer.from('agent'), creator.toBuffer(), idBuffer], programId);
}

export async function findAgentTokenMintPda(agent: PublicKey, programId: PublicKey): Promise<[PublicKey, number]> {
  return PublicKey.findProgramAddressSync([Buffer.from('agent_token'), agent.toBuffer()], programId);
}

export async function findAgentSolVaultPda(agent: PublicKey, programId: PublicKey): Promise<[PublicKey, number]> {
  return PublicKey.findProgramAddressSync([Buffer.from('agent_sol_vault'), agent.toBuffer()], programId);
}

export async function findAgentVaultStatePda(agent: PublicKey, programId: PublicKey): Promise<[PublicKey, number]> {
  return PublicKey.findProgramAddressSync([Buffer.from('agent_vault_state'), agent.toBuffer()], programId);
}

export async function findFeeVaultPda(agent: PublicKey, programId: PublicKey): Promise<[PublicKey, number]> {
  return PublicKey.findProgramAddressSync([Buffer.from('fee_vault'), agent.toBuffer()], programId);
}

// Helper to convert string to fixed-size byte array
export function stringToBytes(str: string, size: number): number[] {
  const bytes = new Array(size).fill(0);
  const strBytes = Buffer.from(str, 'utf8');
  for (let i = 0; i < Math.min(strBytes.length, size); i++) {
    bytes[i] = strBytes[i];
  }
  return bytes;
}

// Helper to convert byte array to string
export function bytesToString(bytes: number[]): string {
  const end = bytes.indexOf(0);
  const relevant = end === -1 ? bytes : bytes.slice(0, end);
  return Buffer.from(relevant).toString('utf8');
}
