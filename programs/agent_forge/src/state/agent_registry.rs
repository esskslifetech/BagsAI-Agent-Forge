use anchor_lang::prelude::*;

#[account]
pub struct AgentRegistry {
    pub authority: Pubkey,
    pub protocol_fee_bps: u16,
    pub total_agents: u64,
    pub bump: u8,
}

impl AgentRegistry {
    pub const INIT_SPACE: usize = 8 + 32 + 2 + 8 + 1;
}
