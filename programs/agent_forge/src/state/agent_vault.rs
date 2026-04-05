use anchor_lang::prelude::*;

#[account]
pub struct AgentVault {
    pub agent: Pubkey,
    pub balance_lamports: u64,
    pub last_day_id: u64,
    pub actions_today: u8,
    pub bump: u8,
}

impl AgentVault {
    pub const INIT_SPACE: usize = 8 + 32 + 8 + 8 + 1 + 1;
}
