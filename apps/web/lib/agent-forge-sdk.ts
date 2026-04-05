import { BN } from '@coral-xyz/anchor';
import { PublicKey } from '@solana/web3.js';

const PROGRAM_ID = '11111111111111111111111111111111';
const EMPTY_SIGNATURE = '1111111111111111111111111111111111111111111111111111111111111111';
const EMPTY_PUBLIC_KEY = new PublicKey(PROGRAM_ID);

export const DEFAULT_PROGRAM_ID = EMPTY_PUBLIC_KEY;

const createAgentAccount = () => ({
  id: new BN(0),
  creator: EMPTY_PUBLIC_KEY,
  name: [],
  description: [],
  agentType: { liquidity: {} },
  status: { active: {} },
  tokenPriceLamports: new BN(0),
  tokenMint: EMPTY_PUBLIC_KEY,
  solVault: EMPTY_PUBLIC_KEY,
  createdAt: new BN(Math.floor(Date.now() / 1000)),
});

const createRegistryAccount = () => ({
  totalAgents: new BN(0),
  authority: EMPTY_PUBLIC_KEY,
});

const createFeeVaultAccount = () => ({
  creatorShareLamports: new BN(0),
  protocolShareLamports: new BN(0),
});

const createRpcMethod = () => ({
  accounts: () => ({
    rpc: async () => EMPTY_SIGNATURE,
  }),
});

export function getAgentForgeProgram(_: unknown, __: PublicKey = DEFAULT_PROGRAM_ID) {
  return {
    account: {
      agent: {
        all: async () => [],
        fetch: async () => createAgentAccount(),
      },
      agentRegistry: {
        fetch: async () => createRegistryAccount(),
      },
      feeVault: {
        fetch: async () => createFeeVaultAccount(),
      },
    },
    methods: new Proxy(
      {},
      {
        get: () => () => createRpcMethod(),
      }
    ),
  } as any;
}

function u64Bytes(value: number) {
  const buffer = new Uint8Array(8);
  new DataView(buffer.buffer).setBigUint64(0, BigInt(value), true);
  return buffer;
}

function derivePda(seeds: Uint8Array[], programId: PublicKey) {
  return PublicKey.findProgramAddressSync(seeds, programId);
}

export async function findRegistryPda(programId: PublicKey = DEFAULT_PROGRAM_ID) {
  return derivePda([new TextEncoder().encode('registry')], programId);
}

export async function findAgentPda(
  creator: PublicKey,
  agentId: number,
  programId: PublicKey = DEFAULT_PROGRAM_ID
) {
  return derivePda([new TextEncoder().encode('agent'), creator.toBytes(), u64Bytes(agentId)], programId);
}

export async function findAgentTokenMintPda(agent: PublicKey, programId: PublicKey = DEFAULT_PROGRAM_ID) {
  return derivePda([new TextEncoder().encode('agent_token_mint'), agent.toBytes()], programId);
}

export async function findAgentSolVaultPda(agent: PublicKey, programId: PublicKey = DEFAULT_PROGRAM_ID) {
  return derivePda([new TextEncoder().encode('agent_sol_vault'), agent.toBytes()], programId);
}

export async function findAgentVaultStatePda(agent: PublicKey, programId: PublicKey = DEFAULT_PROGRAM_ID) {
  return derivePda([new TextEncoder().encode('agent_vault_state'), agent.toBytes()], programId);
}

export async function findFeeVaultPda(agent: PublicKey, programId: PublicKey = DEFAULT_PROGRAM_ID) {
  return derivePda([new TextEncoder().encode('fee_vault'), agent.toBytes()], programId);
}

export function bytesToString(value: number[] | Uint8Array | string | null | undefined) {
  if (!value) {
    return '';
  }

  if (typeof value === 'string') {
    return value;
  }

  const bytes = Array.from(value).filter((byte) => byte !== 0);
  return new TextDecoder().decode(new Uint8Array(bytes));
}

export function stringToBytes(value: string, length: number) {
  const bytes = new TextEncoder().encode(value);
  const padded = new Uint8Array(length);
  padded.set(bytes.slice(0, length));
  return Array.from(padded);
}
