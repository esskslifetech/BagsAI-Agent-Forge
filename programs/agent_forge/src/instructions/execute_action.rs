use anchor_lang::prelude::*;

use crate::{errors::AgentForgeError, state::*};

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct ActionData {
    pub action_type: [u8; 32],
    pub amount_lamports: u64,
    pub venue: Pubkey,
    pub target_token: Pubkey,
}

#[derive(Accounts)]
pub struct ExecuteAction<'info> {
    #[account(mut)]
    pub agent: Account<'info, Agent>,

    #[account(
        mut,
        seeds = [b"agent_vault_state", agent.key().as_ref()],
        bump = agent_vault_state.bump,
        constraint = agent_vault_state.agent == agent.key()
    )]
    pub agent_vault_state: Account<'info, AgentVault>,

    #[account(
        mut,
        seeds = [b"agent_sol_vault", agent.key().as_ref()],
        bump
    )]
    /// CHECK: PDA-owned system account used as a SOL vault.
    pub agent_sol_vault: UncheckedAccount<'info>,

    #[account(
        mut,
        seeds = [b"fee_vault", agent.key().as_ref()],
        bump = fee_vault.bump,
        constraint = fee_vault.agent == agent.key()
    )]
    pub fee_vault: Account<'info, FeeVault>,

    #[account(mut, seeds = [b"agent_registry"], bump = registry.bump)]
    pub registry: Account<'info, AgentRegistry>,

    #[account(mut)]
    /// CHECK: destination system account receiving lamports.
    pub destination: UncheckedAccount<'info>,

    pub keeper: Signer<'info>,

    pub system_program: Program<'info, System>,
}

pub fn execute_action(ctx: Context<ExecuteAction>, action_data: ActionData, intent_hash: [u8; 32]) -> Result<()> {
    let agent = &mut ctx.accounts.agent;
    let vault_state = &mut ctx.accounts.agent_vault_state;
    let fee_vault = &mut ctx.accounts.fee_vault;

    require!(agent.status == AgentStatus::Active, AgentForgeError::AgentPaused);

    let clock = Clock::get()?;
    let day_id = (clock.unix_timestamp as u64) / 86_400;
    if vault_state.last_day_id != day_id {
        vault_state.last_day_id = day_id;
        vault_state.actions_today = 0;
    }

    require!(
        vault_state.actions_today < agent.risk_limits.max_actions_per_day,
        AgentForgeError::DailyActionLimitExceeded
    );

    require!(
        action_data.amount_lamports <= agent.risk_limits.max_spend_per_action_lamports,
        AgentForgeError::SpendLimitExceeded
    );

    if agent.risk_limits.venue_count > 0 {
        let mut found = false;
        for i in 0..agent.risk_limits.venue_count as usize {
            if agent.risk_limits.allowed_venues[i] == action_data.venue {
                found = true;
                break;
            }
        }
        require!(found, AgentForgeError::VenueNotAllowed);
    }

    require!(
        vault_state.balance_lamports >= action_data.amount_lamports,
        AgentForgeError::InsufficientFunds
    );

    let protocol_fee_bps = ctx.accounts.registry.protocol_fee_bps as u64;

    let protocol_fee = action_data
        .amount_lamports
        .checked_mul(protocol_fee_bps)
        .ok_or(AgentForgeError::ArithmeticOverflow)?
        / 10_000;

    let creator_fee = action_data.amount_lamports
        .checked_mul(2_000)
        .ok_or(AgentForgeError::ArithmeticOverflow)?
        / 10_000;

    let holder_fee = action_data.amount_lamports
        .checked_mul(7_000)
        .ok_or(AgentForgeError::ArithmeticOverflow)?
        / 10_000;

    let vault_signer_seeds: &[&[u8]] = &[b"agent_sol_vault", agent.key().as_ref(), &[ctx.bumps.agent_sol_vault]];

    let cpi_accounts = anchor_lang::system_program::Transfer {
        from: ctx.accounts.agent_sol_vault.to_account_info(),
        to: ctx.accounts.destination.to_account_info(),
    };
    let cpi_ctx = CpiContext::new_with_signer(ctx.accounts.system_program.to_account_info(), cpi_accounts, &[vault_signer_seeds]);
    anchor_lang::system_program::transfer(cpi_ctx, action_data.amount_lamports)?;

    vault_state.balance_lamports = vault_state
        .balance_lamports
        .checked_sub(action_data.amount_lamports)
        .ok_or(AgentForgeError::ArithmeticOverflow)?;

    fee_vault.total_fees_lamports = fee_vault
        .total_fees_lamports
        .checked_add(protocol_fee)
        .ok_or(AgentForgeError::ArithmeticOverflow)?;

    fee_vault.creator_share_lamports = fee_vault
        .creator_share_lamports
        .checked_add(creator_fee)
        .ok_or(AgentForgeError::ArithmeticOverflow)?;

    fee_vault.holder_share_lamports = fee_vault
        .holder_share_lamports
        .checked_add(holder_fee)
        .ok_or(AgentForgeError::ArithmeticOverflow)?;

    fee_vault.protocol_share_lamports = fee_vault
        .protocol_share_lamports
        .checked_add(protocol_fee)
        .ok_or(AgentForgeError::ArithmeticOverflow)?;

    vault_state.actions_today = vault_state
        .actions_today
        .checked_add(1)
        .ok_or(AgentForgeError::ArithmeticOverflowU8)?;

    // Emit ActionExecuted event
    emit!(ActionExecuted {
        agent: agent.key(),
        keeper: ctx.accounts.keeper.key(),
        action_type: action_data.action_type,
        amount_lamports: action_data.amount_lamports,
        destination: ctx.accounts.destination.key(),
        intent_hash,
        timestamp: clock.unix_timestamp,
    });

    Ok(())
}

#[event]
pub struct ActionExecuted {
    pub agent: Pubkey,
    pub keeper: Pubkey,
    pub action_type: [u8; 32],
    pub amount_lamports: u64,
    pub destination: Pubkey,
    pub intent_hash: [u8; 32],
    pub timestamp: i64,
}
