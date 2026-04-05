use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token::{self, Mint, Token, TokenAccount, Transfer},
};

use crate::{errors::AgentForgeError, state::*};

#[derive(Accounts)]
pub struct BuyPrimaryTokens<'info> {
    #[account(mut)]
    pub agent: Account<'info, Agent>,

    #[account(
        mut,
        seeds = [b"agent_token", agent.key().as_ref()],
        bump
    )]
    pub agent_token_mint: Account<'info, Mint>,

    #[account(
        mut,
        associated_token::mint = agent_token_mint,
        associated_token::authority = agent.creator
    )]
    pub creator_agent_token_ata: Account<'info, TokenAccount>,

    #[account(mut)]
    pub buyer: Signer<'info>,

    #[account(
        init_if_needed,
        payer = buyer,
        associated_token::mint = agent_token_mint,
        associated_token::authority = buyer
    )]
    pub buyer_agent_token_ata: Account<'info, TokenAccount>,

    #[account(mut)]
    /// CHECK: must equal agent.creator.
    pub creator_sol_account: UncheckedAccount<'info>,

    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
}

pub fn buy_primary_tokens(ctx: Context<BuyPrimaryTokens>, token_amount: u64) -> Result<()> {
    require!(
        ctx.accounts.creator_sol_account.key() == ctx.accounts.agent.creator,
        AgentForgeError::InvalidCreatorSolAccount
    );

    let agent = &ctx.accounts.agent;

    let total_cost_lamports = token_amount
        .checked_mul(agent.token_price_lamports)
        .ok_or(AgentForgeError::ArithmeticOverflow)?;

    let cpi_accounts = anchor_lang::system_program::Transfer {
        from: ctx.accounts.buyer.to_account_info(),
        to: ctx.accounts.creator_sol_account.to_account_info(),
    };
    let cpi_ctx = CpiContext::new(ctx.accounts.system_program.to_account_info(), cpi_accounts);
    anchor_lang::system_program::transfer(cpi_ctx, total_cost_lamports)?;

    let agent_signer_seeds: &[&[u8]] = &[
        b"agent",
        agent.creator.as_ref(),
        &agent.id.to_le_bytes(),
        &[agent.bump],
    ];

    let cpi_accounts = Transfer {
        from: ctx.accounts.creator_agent_token_ata.to_account_info(),
        to: ctx.accounts.buyer_agent_token_ata.to_account_info(),
        authority: ctx.accounts.agent.to_account_info(),
    };
    let cpi_ctx = CpiContext::new_with_signer(
        ctx.accounts.token_program.to_account_info(),
        cpi_accounts,
        &[agent_signer_seeds],
    );
    token::transfer(cpi_ctx, token_amount)?;

    // Emit TokensPurchased event
    emit!(TokensPurchased {
        agent: agent.key(),
        buyer: ctx.accounts.buyer.key(),
        token_amount,
        sol_cost_lamports: total_cost_lamports,
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

#[event]
pub struct TokensPurchased {
    pub agent: Pubkey,
    pub buyer: Pubkey,
    pub token_amount: u64,
    pub sol_cost_lamports: u64,
    pub timestamp: i64,
}
