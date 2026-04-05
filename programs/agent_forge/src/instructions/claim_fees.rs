use anchor_lang::prelude::*;

use crate::{errors::AgentForgeError, state::*};

#[derive(Accounts)]
pub struct ClaimFees<'info> {
    #[account(mut)]
    pub agent: Account<'info, Agent>,

    #[account(
        mut,
        seeds = [b"fee_vault", agent.key().as_ref()],
        bump = fee_vault.bump,
        constraint = fee_vault.agent == agent.key()
    )]
    pub fee_vault: Account<'info, FeeVault>,

    #[account(
        mut,
        seeds = [b"agent_sol_vault", agent.key().as_ref()],
        bump
    )]
    /// CHECK: PDA-owned system account used as a SOL vault.
    pub agent_sol_vault: UncheckedAccount<'info>,

    #[account(mut)]
    pub claimant: Signer<'info>,

    #[account(mut)]
    /// CHECK: Destination account for fee withdrawal.
    pub destination: UncheckedAccount<'info>,

    #[account(seeds = [b"agent_registry"], bump = registry.bump)]
    pub registry: Account<'info, AgentRegistry>,

    pub system_program: Program<'info, System>,
}

pub fn claim_creator_fees(ctx: Context<ClaimFees>) -> Result<()> {
    let agent = &ctx.accounts.agent;
    let fee_vault = &mut ctx.accounts.fee_vault;

    // Only creator can claim creator fees
    require!(
        ctx.accounts.claimant.key() == agent.creator,
        AgentForgeError::Unauthorized
    );

    let claim_amount = fee_vault.creator_share_lamports;
    require!(claim_amount > 0, AgentForgeError::InsufficientFunds);

    // Transfer from agent_sol_vault to destination
    let agent_key = agent.key();
    let vault_signer_seeds: &[&[u8]] = &[
        b"agent_sol_vault",
        agent_key.as_ref(),
        &[ctx.bumps.agent_sol_vault],
    ];

    let cpi_accounts = anchor_lang::system_program::Transfer {
        from: ctx.accounts.agent_sol_vault.to_account_info(),
        to: ctx.accounts.destination.to_account_info(),
    };
    let cpi_ctx = CpiContext::new_with_signer(
        ctx.accounts.system_program.to_account_info(),
        cpi_accounts,
        &[vault_signer_seeds],
    );
    anchor_lang::system_program::transfer(cpi_ctx, claim_amount)?;

    // Update fee vault
    fee_vault.creator_share_lamports = 0;
    fee_vault.total_fees_lamports = fee_vault
        .total_fees_lamports
        .checked_sub(claim_amount)
        .ok_or(AgentForgeError::ArithmeticOverflow)?;

    // emit!(FeesClaimed {
    //     agent: agent.key(),
    //     claimant: ctx.accounts.claimant.key(),
    //     amount: claim_amount,
    //     claim_type: string_to_bytes("creator", 32),
    //     timestamp: Clock::get()?.unix_timestamp,
    // });

    Ok(())
}

pub fn claim_protocol_fees(ctx: Context<ClaimFees>) -> Result<()> {
    let fee_vault = &mut ctx.accounts.fee_vault;
    let registry = &ctx.accounts.registry;

    // Only protocol authority can claim protocol fees
    require!(
        ctx.accounts.claimant.key() == registry.authority,
        AgentForgeError::Unauthorized
    );

    let claim_amount = fee_vault.protocol_share_lamports;
    require!(claim_amount > 0, AgentForgeError::InsufficientFunds);

    // Transfer from agent_sol_vault to destination
    let agent_key = ctx.accounts.agent.key();
    let vault_signer_seeds: &[&[u8]] = &[
        b"agent_sol_vault",
        agent_key.as_ref(),
        &[ctx.bumps.agent_sol_vault],
    ];

    let cpi_accounts = anchor_lang::system_program::Transfer {
        from: ctx.accounts.agent_sol_vault.to_account_info(),
        to: ctx.accounts.destination.to_account_info(),
    };
    let cpi_ctx = CpiContext::new_with_signer(
        ctx.accounts.system_program.to_account_info(),
        cpi_accounts,
        &[vault_signer_seeds],
    );
    anchor_lang::system_program::transfer(cpi_ctx, claim_amount)?;

    // Update fee vault
    fee_vault.protocol_share_lamports = 0;
    fee_vault.total_fees_lamports = fee_vault
        .total_fees_lamports
        .checked_sub(claim_amount)
        .ok_or(AgentForgeError::ArithmeticOverflow)?;

    // emit!(FeesClaimed {
    //     agent: ctx.accounts.agent.key(),
    //     claimant: ctx.accounts.claimant.key(),
    //     amount: claim_amount,
    //     claim_type: string_to_bytes("protocol", 32),
    //     timestamp: Clock::get()?.unix_timestamp,
    // });

    Ok(())
}

// Helper function to convert string to fixed-size byte array
fn string_to_bytes(str: &str, size: usize) -> [u8; 32] {
    let mut bytes = [0u8; 32];
    let str_bytes = str.as_bytes();
    let len = str_bytes.len().min(size);
    bytes[..len].copy_from_slice(&str_bytes[..len]);
    bytes
}

// #[event]
// pub struct FeesClaimed {
//     pub agent: Pubkey,
//     pub claimant: Pubkey,
//     pub amount: u64,
//     pub claim_type: [u8; 32],
//     pub timestamp: i64,
// }
