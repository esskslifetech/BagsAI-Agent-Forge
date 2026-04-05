use anchor_lang::prelude::*;

#[account]
pub struct Agent {
    pub id: u64,
    pub creator: Pubkey,
    pub agent_type: AgentType,
    pub status: AgentStatus,
    pub config_hash: [u8; 32],
    pub risk_limits: RiskLimits,
    pub token_mint: Pubkey,
    pub sol_vault: Pubkey,
    pub name: [u8; 64],
    pub description: [u8; 256],
    pub created_at: i64,
    pub token_price_lamports: u64,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq)]
pub enum AgentType {
    Promotion,
    Liquidity,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq)]
pub enum AgentStatus {
    Active,
    Paused,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct RiskLimits {
    pub max_spend_per_action_lamports: u64,
    pub max_actions_per_day: u8,
    pub max_slippage_bps: u16,
    pub allowed_venues: [Pubkey; 8],
    pub venue_count: u8,
}

impl Agent {
    pub const INIT_SPACE: usize = 8
        + 8
        + 32
        + 1
        + 1
        + 32
        + (8 + 1 + 2 + (32 * 8) + 1)
        + 32
        + 32
        + 64
        + 256
        + 8
        + 8
        + 1;
}
