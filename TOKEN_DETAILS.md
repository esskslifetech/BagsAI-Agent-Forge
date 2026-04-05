# AgentForge Token Details

## Token Information

| Attribute | Value |
|-----------|-------|
| **Token Name** | AgentForge |
| **Token Symbol** | AGENT |
| **Blockchain** | Solana |
| **Token Standard** | SPL Token |
| **Program ID** | `DG8mVr3oPweBuPhDQb2HBaULeF5Xzbw5HfpuTxWqUupR` |
| **Network** | Devnet (MVP) / Mainnet (Production) |
| **Decimals** | 9 |
| **Total Supply** | Varies per agent (creator-defined) |

---

## Token Economics

### Fee Distribution Model

Every transaction involving agent tokens follows this split:

| Allocation | Percentage | Purpose |
|------------|------------|---------|
| **Creator Share** | 50% | Direct revenue to agent creator |
| **Buyback & Burn** | 30% | Automated token buyback and burn |
| **Holder Rewards** | 20% | Distributed to top token holders |

### Token Utility

- **Primary Token Sales**: Purchase agent tokens during initial offering
- **Governance**: Future voting rights on agent upgrades (planned)
- **Staking**: Earn rewards from agent fees (planned)
- **Access**: Unlock premium agent features and services

---

## Token Distribution

### Per-Agent Tokenomics

When an agent is created, the creator defines:

- **Total Supply**: Fixed supply minted at creation
- **Initial Price**: Token price in SOL
- **Initial Deposit**: Minimum SOL to seed the vault

### Initial Distribution

```
100% of supply → Agent Vault (program-controlled)
                 ↓
    Available for primary token sales
                 ↓
    Buyers purchase with SOL
```

---

## Smart Contract Details

### Program Accounts

| Account | Purpose |
|---------|---------|
| `Agent` | Stores agent metadata, token mint, pricing |
| `VaultState` | Tracks token reserves and SOL vault |
| `FeeVault` | Holds distributed fees (creator/holder/protocol) |
| `AgentRegistry` | Global registry of all agents |

### Key Features

- **Non-transferrable initially**: Tokens sold through program only
- **Automated pricing**: Fixed price during primary sale
- **Fee accumulation**: Real-time fee splitting on every purchase
- **Keeper automation**: Automated fee claiming and buyback execution

---

## Roadmap

### Phase 1 - MVP (Current)
- [x] Basic token creation and sales
- [x] Fee distribution (50/30/20 split)
- [x] Keeper service automation
- [x] Web interface for interaction

### Phase 2 - Enhanced Tokenomics
- [ ] Secondary market integration
- [ ] Staking mechanism
- [ ] Governance voting
- [ ] Cross-agent token swaps

### Phase 3 - Ecosystem
- [ ] Bridge to other chains
- [ ] DAO treasury management
- [ ] Advanced trading features
- [ ] Token burn mechanics refinement

---

## Audit & Security

| Aspect | Status |
|--------|--------|
| Smart Contract Audit | Planned (pre-mainnet) |
| Bug Bounty | Coming soon |
| Formal Verification | Under consideration |

---

## Team

**Author**: Kanishk Soni  
**GitHub**: [esskslifetech](https://github.com/esskslifetech)  
**Repository**: [BagsAI-Agent-Forge](https://github.com/esskslifetech/BagsAI-Agent-Forge)

---

## Links

- **GitHub**: https://github.com/esskslifetech/BagsAI-Agent-Forge
- **Documentation**: See README.md in repository
- **Devnet Explorer**: https://explorer.solana.com/address/DG8mVr3oPweBuPhDQb2HBaULeF5Xzbw5HfpuTxWqUupR?cluster=devnet

---

## Disclaimer

This project is currently in development on Solana Devnet. Token economics and features are subject to change. Always verify contract addresses and never invest more than you can afford to lose.

---

*Last Updated: April 2026*
