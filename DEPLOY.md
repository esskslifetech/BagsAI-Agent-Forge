# AgentForge Deployment Guide

## Prerequisites

Before deploying, ensure you have:

1. **Solana CLI** (v1.18.0 or later)
   ```bash
   sh -c "$(curl -sSfL https://release.solana.com/v1.18.0/install)"
   ```

2. **Anchor CLI** (v0.29.0) - MUST be installed via cargo, NOT avm
   ```bash
   cargo install --git https://github.com/coral-xyz/anchor --tag v0.29.0 anchor-cli --locked
   ```
   
   ⚠️ **Important**: If you get GLIBC errors, your system is too old for the prebuilt binaries. Use cargo install instead of avm.

3. **Rust** with BPF target
   ```bash
   rustup target add bpfel-unknown-unknown
   ```

4. **Node.js** (v18 or v20)

## Quick Deploy (One Command)

Once prerequisites are installed:

```bash
cd /home/k-s/Documents/Projects/bagsai_agent_forge
./scripts/deploy-devnet.sh
```

This script will:
- Check prerequisites
- Switch to devnet
- Build the program
- Deploy to devnet
- Update all program IDs in source files
- Rebuild the SDK

## Manual Deploy (Step by Step)

If the automated script fails, follow these steps:

### 1. Configure Solana CLI

```bash
solana config set --url devnet
solana config get
```

### 2. Ensure you have devnet SOL

```bash
solana balance
# If less than 2 SOL:
solana airdrop 2
```

### 3. Build the Program

```bash
cd programs/agent_forge
anchor build
```

This creates:
- `target/deploy/agent_forge.so` - The compiled program
- `target/deploy/agent_forge-keypair.json` - Program keypair

### 4. Deploy

```bash
anchor deploy --provider.cluster devnet
```

Note the program ID from the output.

### 5. Update Program ID

Replace `AgForGE1111111111111111111111111111111111` with your deployed program ID in:

1. `programs/agent_forge/src/lib.rs`
   ```rust
   declare_id!("YOUR_PROGRAM_ID_HERE");
   ```

2. `Anchor.toml`
   ```toml
   [programs.devnet]
   agent_forge = "YOUR_PROGRAM_ID_HERE"
   ```

3. `packages/sdk/src/program.ts`
   ```typescript
   export const DEFAULT_PROGRAM_ID = new PublicKey('YOUR_PROGRAM_ID_HERE');
   ```

4. `target/idl/agent_forge.json` and `packages/sdk/idl/agent_forge.json`
   ```json
   "metadata": {
     "address": "YOUR_PROGRAM_ID_HERE"
   }
   ```

### 6. Rebuild SDK

```bash
npm run build:sdk
```

### 7. Update Environment Files

Create `.env` files:

**apps/web/.env.local:**
```
NEXT_PUBLIC_RPC_URL=https://api.devnet.solana.com
NEXT_PUBLIC_PROGRAM_ID=YOUR_PROGRAM_ID_HERE
```

**services/keeper/.env:**
```
SOLANA_RPC_URL=https://api.devnet.solana.com
PROGRAM_ID=YOUR_PROGRAM_ID_HERE
CHECK_INTERVAL_SECONDS=30
# KEEPER_KEYPAIR=base64_encoded_keypair_optional
```

## Verification

After deployment, verify the program:

```bash
solana program show YOUR_PROGRAM_ID_HERE --url devnet
```

View on explorer:
```
https://explorer.solana.com/address/YOUR_PROGRAM_ID_HERE?cluster=devnet
```

## Troubleshooting

### GLIBC Error with Anchor

**Problem**: `version 'GLIBC_2.39' not found`

**Solution**: Build from source instead of using avm:
```bash
cargo uninstall anchor-cli  # Remove broken install
cargo install --git https://github.com/coral-xyz/anchor --tag v0.29.0 anchor-cli --locked
```

### Missing BPF SDK

**Problem**: `Solana SDK path does not exist`

**Solution**: Reinstall Solana CLI with proper SDK:
```bash
sh -c "$(curl -sSfL https://release.solana.com/v1.18.0/install)"
export PATH="$HOME/.local/share/solana/install/active_release/bin:$PATH"
```

### Build Failures

**Problem**: Program fails to build

**Solution**: 
1. Clean build artifacts:
   ```bash
   cargo clean
   rm -rf target
   ```
2. Update dependencies:
   ```bash
   cargo update
   ```
3. Rebuild:
   ```bash
   anchor build
   ```

### Deployment Failures

**Problem**: `Insufficient funds`

**Solution**: Request more devnet SOL:
```bash
solana airdrop 2
solana airdrop 2  # Can request multiple times
```

## Post-Deployment Testing

1. **Initialize Registry:**
   Use the web app or SDK to call `initializeRegistry`

2. **Create Test Agent:**
   Use the web app at `/create` to create a test agent

3. **Verify on Explorer:**
   Check that accounts were created with the expected data

## Production Deployment

For mainnet deployment:

1. Update `Anchor.toml` to use `mainnet` cluster
2. Ensure you have ~0.5 SOL for deployment costs
3. Run `anchor deploy --provider.cluster mainnet`
4. Update all program IDs as described above

⚠️ **Mainnet deployment is irreversible and costs real SOL. Test thoroughly on devnet first.**

## Current Status

- ✅ Program code complete and tested with `cargo build`
- ✅ IDL generated and SDK built
- ✅ Web app scaffolded with all pages
- ✅ Keeper service ready
- ⏳ **Pending**: Devnet deployment (blocked by BPF SDK installation)

The program is ready for deployment once the Solana BPF SDK is properly installed on your system.
