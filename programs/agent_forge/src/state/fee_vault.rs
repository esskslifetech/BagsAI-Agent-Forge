use anchor_lang::prelude::*;

#[account]
pub struct FeeVault {
    pub agent: Pubkey,
    pub total_fees_lamports: u64,
    pub creator_share_lamports: u64,
    pub holder_share_lamports: u64,
    pub protocol_share_lamports: u64,
    pub bump: u8,
}

impl FeeVault {
    pub const INIT_SPACE: usize = 8 + 32 + 8 + 8 + 8 + 8 + 1;
}
