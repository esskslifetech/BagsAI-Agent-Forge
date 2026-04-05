#!/bin/bash
set -e

echo "=== AgentForge Devnet Deployment Script ==="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check prerequisites
check_prereq() {
    if ! command -v $1 &> /dev/null; then
        echo -e "${RED}Error: $1 is not installed${NC}"
        return 1
    fi
    echo -e "${GREEN}✓ $1 found${NC}"
    return 0
}

echo "Checking prerequisites..."
check_prereq solana || exit 1
check_prereq anchor || exit 1
check_prereq cargo || exit 1

# Check Solana CLI version
SOLANA_VERSION=$(solana --version | awk '{print $2}')
echo "Solana CLI version: $SOLANA_VERSION"

# Check Anchor CLI version
ANCHOR_VERSION=$(anchor --version | awk '{print $2}')
echo "Anchor CLI version: $ANCHOR_VERSION"

echo ""
echo "=== Setting up for devnet ==="

# Set Solana config to devnet
solana config set --url devnet
echo -e "${GREEN}✓ Solana config set to devnet${NC}"

# Check wallet balance
BALANCE=$(solana balance 2>/dev/null || echo "0")
echo "Current wallet balance: $BALANCE SOL"

if (( $(echo "$BALANCE < 2" | bc -l) )); then
    echo -e "${YELLOW}Warning: Low balance. Requesting airdrop...${NC}"
    solana airdrop 2
    sleep 5
    BALANCE=$(solana balance)
    echo "New balance: $BALANCE SOL"
fi

echo ""
echo "=== Building program ==="

# Build the program
cd programs/agent_forge
anchor build

echo -e "${GREEN}✓ Program built successfully${NC}"

# Get the program ID from keypair
PROGRAM_ID=$(solana-keygen pubkey target/deploy/agent_forge-keypair.json 2>/dev/null || echo "")
if [ -z "$PROGRAM_ID" ]; then
    echo -e "${YELLOW}Generating new program keypair...${NC}"
    solana-keygen new --no-passphrase --outfile target/deploy/agent_forge-keypair.json
    PROGRAM_ID=$(solana-keygen pubkey target/deploy/agent_forge-keypair.json)
fi

echo "Program ID: $PROGRAM_ID"

echo ""
echo "=== Deploying to devnet ==="

# Deploy
anchor deploy --provider.cluster devnet

echo -e "${GREEN}✓ Program deployed successfully${NC}"

# Update program ID in all relevant files
echo ""
echo "=== Updating program ID in source files ==="

# Update lib.rs
cd ../..
sed -i "s/declare_id!(\".*\")/declare_id!(\"$PROGRAM_ID\")/" programs/agent_forge/src/lib.rs
echo -e "${GREEN}✓ Updated programs/agent_forge/src/lib.rs${NC}"

# Update Anchor.toml
sed -i "s/agent_forge = \".*\"/agent_forge = \"$PROGRAM_ID\"/" Anchor.toml
echo -e "${GREEN}✓ Updated Anchor.toml${NC}"

# Update SDK constants
sed -i "s/DEFAULT_PROGRAM_ID = new PublicKey('.*')/DEFAULT_PROGRAM_ID = new PublicKey('$PROGRAM_ID')/" packages/sdk/src/program.ts
echo -e "${GREEN}✓ Updated packages/sdk/src/program.ts${NC}"

# Update IDL
cat target/idl/agent_forge.json | jq --arg id "$PROGRAM_ID" '.metadata.address = $id' > target/idl/agent_forge.json.tmp && mv target/idl/agent_forge.json.tmp target/idl/agent_forge.json
cp target/idl/agent_forge.json packages/sdk/idl/
echo -e "${GREEN}✓ Updated IDL files${NC}"

echo ""
echo "=== Building SDK with updated program ID ==="
cd packages/sdk
npm run build
cd ../..

echo ""
echo -e "${GREEN}=== Deployment Complete ===${NC}"
echo ""
echo "Program ID: $PROGRAM_ID"
echo "Explorer: https://explorer.solana.com/address/$PROGRAM_ID?cluster=devnet"
echo ""
echo "Next steps:"
echo "1. Update .env files in apps/web and services/keeper with the new PROGRAM_ID"
echo "2. Run 'npm run build:sdk' to rebuild the SDK"
echo "3. Start the web app with 'npm run dev:web'"
echo "4. Start the keeper with 'npm run dev:keeper'"
