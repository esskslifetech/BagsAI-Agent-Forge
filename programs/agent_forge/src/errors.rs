use anchor_lang::prelude::*;

#[error_code]
pub enum AgentForgeError {
    #[msg("Unauthorized")]
    Unauthorized,

    #[msg("Name too long")]
    NameTooLong,

    #[msg("Description too long")]
    DescriptionTooLong,

    #[msg("Arithmetic overflow")]
    ArithmeticOverflow,

    #[msg("Arithmetic overflow (u8)")]
    ArithmeticOverflowU8,

    #[msg("Agent is paused")]
    AgentPaused,

    #[msg("Daily action limit exceeded")]
    DailyActionLimitExceeded,

    #[msg("Spend limit exceeded")]
    SpendLimitExceeded,

    #[msg("Venue not allowed")]
    VenueNotAllowed,

    #[msg("Insufficient funds")]
    InsufficientFunds,

    #[msg("Invalid creator SOL account")]
    InvalidCreatorSolAccount,
}
