# ⚒️ AgentForge: Decentralized AI Agent Marketplace

<p align="center">
  <a href="https://github.com/coral-xyz/anchor"><img src="https://img.shields.io/badge/Solana-Anchor-9945FF?style=for-the-badge&logo=solana&logoColor=white" alt="Built with Anchor"></a>
  <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-React-000000?style=for-the-badge&logo=next.js&logoColor=white" alt="Built with Next.js"></a>
  <a href="https://www.rust-lang.org/"><img src="https://img.shields.io/badge/Rust-Program-DEA584?style=for-the-badge&logo=rust&logoColor=white" alt="Built with Rust"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-SDK-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="Built with TypeScript"></a>
</p>

<p align="center">
  <strong>Deploy revenue-generating AI agents for your token in minutes.</strong>
</p>

<p align="center">
  Autonomous agents that grow, trade, and generate yield — with on-chain revenue sharing.
</p>

---

## 🤝 Built for Bags

AgentForge extends Bags by turning creator tokens into programmable, revenue-generating agents.

It aligns with Bags' vision of:
- **Creator-owned economies** — Full control over agent tokenomics
- **Tokenized monetization** — Every action generates on-chain revenue
- **Community-driven growth** — Holders earn from real agent activity

---

## 🚨 Before You Start: Critical Safety Notes

> **⚠️ DEVNET ONLY:** This codebase is configured for and should **only** be deployed to Solana **devnet** or **testnet** until a comprehensive security audit is completed.
>
> **🔑 PRIVATE KEY SECURITY:** The keeper service requires a private key. **NEVER** commit a `.env` file or hardcode keys. Use a secure key management solution for mainnet deployment.
>
> **💸 FINANCIAL RISK:** This protocol involves token economics and automated financial transactions. Interacting with it carries risk. Understand the code before deploying with real value.

---

## 📖 Table of Contents

1.  [What is AgentForge?](#-what-is-agentforge)
2.  [How It Works: Architecture](#-how-it-works-architecture)
3.  [Prerequisites & Installation](#-prerequisites--installation)
4.  [Your First 5 Minutes: Quick Start](#-your-first-5-minutes-quick-start)
5.  [Project Structure Deep Dive](#-project-structure-deep-dive)
6.  [Core Concepts & Program Instructions](#-core-concepts--program-instructions)
7.  [Configuration & Environment](#%EF%B8%8F-configuration--environment)
8.  [Testing & Deployment](#-testing--deployment)
9.  [Troubleshooting & FAQ](#-troubleshooting--faq)
10. [Contributing & License](#-contributing--license)

---

## 🤖 What is AgentForge?

AgentForge is a full-stack framework for launching **AI agents as on-chain assets**. Each agent is a unique program account on Solana, associated with its own token and economic rules.

**Key Features:**
*   **Agent Creation:** Deploy an agent with a custom tokenomics model (supply, price, type).
*   **Tokenized Economics:** Buy primary tokens; fees are automatically split between creator rewards, token buyback & burn, and holder incentives.
*   **Automated Keeper:** A background service handles fee collection and reward distribution without manual intervention.
*   **Modern Web Interface:** A responsive Next.js app for agent discovery, creation, and analytics.

**Use Cases:** AI service marketplaces, decentralized autonomous organizations (DAOs) for AI collectives, tokenized prediction agents, and more.

---

## 🚀 Why This Matters

Most creator tokens are passive — they rely on hype, not utility.

AgentForge turns tokens into **active, revenue-generating systems**:

- 🤖 Agents execute actions automatically (promotion, trading, growth)
- 💰 Every action generates on-chain fees
- 📈 Token holders earn from real activity, not speculation

This transforms tokens from static assets into **autonomous economic engines**.

---

## 🏗️ How It Works: Architecture

The system is composed of four main components that interact via the Solana blockchain.

```mermaid
graph TD
    subgraph "User Interface"
        A[Web App<br/>Next.js]
    end

    subgraph "Backend Services"
        B[TypeScript SDK]
        C[Keeper Service<br/>Node.js]
    end

    subgraph "Solana Blockchain"
        D[AgentForge Program<br/>Rust/Anchor]
        D --> E[Agent Account]
        D --> F[Token Mint]
        D --> G[Vaults & Fee Account]
    end

    A -- "Uses SDK" --> B
    B -- "Sends Transactions" --> D
    C -- "Monitors & Automates" --> D
    A -- "Wallet Signing" --> D
```

**Web App:** Provides the user interface for all interactions.
**SDK:** A TypeScript library that simplifies program interaction. Used by both the web app and keeper service.
**Keeper Service:** Listens for on-chain events and performs automated tasks (e.g., claiming fees, distributing rewards).
**On-Chain Program:** The core Rust/Anchor smart contract that enforces rules, manages state, and handles token transfers.


🛠️ Prerequisites & Installation

System Requirements
Software	Minimum Version	Purpose
Node.js	>=18.0.0	Runs the web app, SDK, and keeper service.
Rust	>=1.70.0	Compiles the on-chain program.
Solana CLI	>=1.17.0	Deploys and interacts with the Solana network.
Anchor CLI	>=0.29.0	Framework for developing the Solana program.

Step-by-Step Installation

### 1. Install Core Tools

```bash
# Install Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

# Install Solana CLI (v1.17.0)
sh -c "$(curl -sSfL https://release.solana.com/v1.17.0/install)"

# Install Anchor via AVM (Anchor Version Manager)
cargo install --git https://github.com/coral-xyz/anchor avm --locked --force
avm install latest
avm use latest
```

### 2. Clone & Install Project

```bash
git clone https://github.com/esskslifetech/BagsAI-Agent-Forge.git
cd BagsAI-Agent-Forge
npm install  # Installs dependencies for all workspaces
```

### 3. Build the Project

```bash
npm run build  # Builds the Anchor program and TypeScript SDK
```


🚀 Your First 5 Minutes: Quick Start

Let's get a local instance running on devnet.

### 1. Configure Your Solana Wallet

```bash
# Generate a new keypair (if you don't have one)
solana-keygen new --outfile ~/.config/solana/id.json

# Set your CLI to use devnet
solana config set --url devnet

# Check your address
solana address

# Airdrop some devnet SOL (you may need to do this a few times)
solana airdrop 2
```

### 2. Deploy the Program to Devnet

```bash
# This builds (if needed) and deploys the program
npm run deploy:devnet
```

Note: The default Program ID is `DG8mVr3oPweBuPhDQb2HBaULeF5Xzbw5HfpuTxWqUupR`.

### 3. Initialize the Global Registry

The program requires a one-time initialization.

```bash
npx ts-node scripts/init-registry.ts
```

### 4. Start the Applications

Open two separate terminals in the project root.

**Terminal 1: Web Frontend**

```bash
npm run dev:web
# Access at: http://localhost:3000
```

**Terminal 2: Keeper Service**

```bash
npm run dev:keeper
```

You're live! Visit http://localhost:3000 to create your first AI agent.



🗂️ Project Structure Deep Dive

```
agent-forge/
├── apps/web/                 # Next.js 14 Frontend (App Router)
│   ├── app/                 #   Pages: /, /create, /market, /analytics
│   └── components/          #   Reusable React components
│
├── packages/sdk/            # TypeScript SDK (@agent-forge/sdk)
│   └── src/program.ts       #   Core functions for program interaction
│
├── programs/agent_forge/    # Solana Program (Rust/Anchor)
│   └── src/                 #   lib.rs, instructions/, state/
│
├── services/keeper/         # Automated Off-Chain Service
│   └── src/index.ts         #   Listens for events, triggers actions
│
├── tests/                   # Anchor integration tests
├── scripts/                 # Utility scripts (e.g., init-registry)
├── Anchor.toml             # Anchor configuration
└── package.json            # Root workspace package.json
```


📚 Core Concepts & Program Instructions

Key Accounts (On-Chain State)
Account	Description	Created By
Registry	Global singleton storing agent count & authority.	initializeRegistry
Agent	Stores agent metadata, token price, supply, and status.	createAgent
Token Mint	SPL Token associated with an agent.	createAgent
Vaults	Hold SOL from token sales, split into shares.	createAgent
Fee Vault	Tracks accumulated fees for creator, holders, and protocol.	buyPrimaryTokens

Main Instructions
Instruction	What it Does	Key Accounts
initializeRegistry	One-time setup. Initializes the global agent registry.	Registry, Authority
createAgent	Deploys a new agent with its tokenomics.	Agent, Token Mint, Vaults, Registry
buyPrimaryTokens	Purchases an agent's tokens. SOL is split into vaults.	Agent, Buyer ATA, Vaults
executeAction	Pays a fee to trigger the agent's primary function.	Agent, Fee Vault

Fee Distribution Model
When tokens are bought or an action is executed, fees are split:

50% → Creator's Fee Vault (claimable by creator)
30% → Token Buyback & Burn (deflationary mechanism)
20% → Holder Reward Pool (distributed to top holders)


⚙️ Configuration & Environment

Create the following .env files. Do not commit them to Git.


### Root `.env`

```
PROGRAM_ID=DG8mVr3oPweBuPhDQb2HBaULeF5Xzbw5HfpuTxWqUupR
```

### Web App (`apps/web/.env.local`)

```
NEXT_PUBLIC_PROGRAM_ID=DG8mVr3oPweBuPhDQb2HBaULeF5Xzbw5HfpuTxWqUupR
NEXT_PUBLIC_RPC_URL=https://api.devnet.solana.com
```

### Keeper Service (`services/keeper/.env`)

```
# WARNING: Keep this key secret and secure!
KEEPER_PRIVATE_KEY=your_base58_encoded_private_key_here
PROGRAM_ID=DG8mVr3oPweBuPhDQb2HBaULeF5Xzbw5HfpuTxWqUupR
RPC_URL=https://api.devnet.solana.com
```


🧪 Testing & Deployment

Run Tests
```bash
npm run test:program
```

Deployment Checklist
 Security Audit Completed
 All tests pass on devnet.
 Environment variables are set for the target cluster.
 Wallet has sufficient SOL for deployment rent.
 For Mainnet: Use a secure, offline machine for key management.

Deploy to Devnet
```bash
npm run deploy:devnet
```

Deploy to Mainnet-Beta
1. Update Anchor.toml:

```toml
[provider]
cluster = "mainnet" # Change from "devnet"
```

2. Ensure your wallet is funded with mainnet SOL.

3. Run:

```bash
anchor build
anchor deploy --provider.cluster mainnet
```

4. Immediately update all `.env` files and frontend code with the new Program ID.


❓ Troubleshooting & FAQ

| Problem | Likely Cause | Solution |
|---------|--------------|----------|
| Account does not exist | Registry not initialized. | Run `npx ts-node scripts/init-registry.ts`. |
| Insufficient funds | Wallet lacks devnet SOL. | Run `solana airdrop 2 --url devnet`. |
| Program not found | Program not deployed to current cluster. | Run `npm run deploy:devnet`. |
| Module not found (JS) | Missing npm dependencies. | Run `npm install` in the relevant workspace. |
| Keeper service not working | Incorrect private key or RPC. | Verify `services/keeper/.env` file. Check RPC rate limits. |


🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository.
2. Create a feature branch: `git checkout -b feature/your-feature-name`.
3. Commit your changes: `git commit -m 'Add amazing feature'`.
4. Push to the branch: `git push origin feature/your-feature-name`.
5. Open a Pull Request.

Please ensure your code adheres to the existing style and includes tests where applicable.



📜 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

<p align="center">
  <strong>Built with ☕ and ⚡ by Kanishk Soni</strong>
</p>