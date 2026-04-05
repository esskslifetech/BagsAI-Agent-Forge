use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token::{self, Mint, MintTo, Token, TokenAccount},
};

use crate::{errors::AgentForgeError, state::*};

#[derive(Accounts)]
pub struct CreateAgent<'info> {
    #[account(mut, seeds = [b"agent_registry"], bump = registry.bump)]
    pub registry: Account<'info, AgentRegistry>,

    #[account(
        init,
        payer = creator,
        space = Agent::INIT_SPACE,
        seeds = [b"agent", creator.key().as_ref(), &registry.total_agents.to_le_bytes()],
        bump
    )]
    pub agent: Account<'info, Agent>,

    #[account(
        init,
        payer = creator,
        mint::decimals = 9,
        mint::authority = agent,
        seeds = [b"agent_token", agent.key().as_ref()],
        bump
    )]
    pub agent_token_mint: Account<'info, Mint>,

    #[account(
        init,
        payer = creator,
        associated_token::mint = agent_token_mint,
        associated_token::authority = creator
    )]
    pub creator_agent_token_ata: Account<'info, TokenAccount>,

    #[account(
        init,
        payer = creator,
        space = AgentVault::INIT_SPACE,
        seeds = [b"agent_vault_state", agent.key().as_ref()],
        bump
    )]
    pub agent_vault_state: Account<'info, AgentVault>,

    #[account(
        init,
        payer = creator,
        seeds = [b"agent_sol_vault", agent.key().as_ref()],
        bump,
        space = 0,
        owner = system_program::ID
    )]
    /// CHECK: PDA-owned system account used as a SOL vault.
    pub agent_sol_vault: UncheckedAccount<'info>,

    #[account(
        init,
        payer = creator,
        space = FeeVault::INIT_SPACE,
        seeds = [b"fee_vault", agent.key().as_ref()],
        bump
    )]
    pub fee_vault: Account<'info, FeeVault>,

    #[account(mut)]
    pub creator: Signer<'info>,

    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub rent: Sysvar<'info, Rent>,
}

pub fn create_agent(
    ctx: Context<CreateAgent>,
    agent_type: AgentType,
    config_hash: [u8; 32],
    name: [u8; 64],
    description: [u8; 256],
    initial_deposit_lamports: u64,
    token_supply: u64,
    token_price_lamports: u64,
    deploy_fee_lamports: u64,
) -> Result<()> {
    require!(
        name.iter().position(|&b| b == 0).unwrap_or(64) <= 64,
        AgentForgeError::NameTooLong
    );
    require!(
        description.iter().position(|&b| b == 0).unwrap_or(256) <= 256,
        AgentForgeError::DescriptionTooLong
    );

    let registry = &mut ctx.accounts.registry;
    let agent = &mut ctx.accounts.agent;

    agent.id = registry.total_agents;
    agent.creator = ctx.accounts.creator.key();
    agent.agent_type = agent_type;
    agent.status = AgentStatus::Active;
    agent.config_hash = config_hash;
    agent.risk_limits = RiskLimits {
        max_spend_per_action_lamports: 1_000_000_000,
        max_actions_per_day: 5,
        max_slippage_bps: 1000,
        allowed_venues: [Pubkey::default(); 8],
        venue_count: 0,
    };
    agent.token_mint = ctx.accounts.agent_token_mint.key();
    agent.sol_vault = ctx.accounts.agent_sol_vault.key();
    agent.name = name;
    agent.description = description;
    agent.created_at = Clock::get()?.unix_timestamp;
    agent.token_price_lamports = token_price_lamports;
    agent.bump = ctx.bumps.agent;

    let vault_state = &mut ctx.accounts.agent_vault_state;
    vault_state.agent = agent.key();
    vault_state.balance_lamports = 0;
    vault_state.last_day_id = 0;
    vault_state.actions_today = 0;
    vault_state.bump = ctx.bumps.agent_vault_state;

    let fee_vault = &mut ctx.accounts.fee_vault;
    fee_vault.agent = agent.key();
    fee_vault.total_fees_lamports = 0;
    fee_vault.creator_share_lamports = 0;
    fee_vault.holder_share_lamports = 0;
    fee_vault.protocol_share_lamports = 0;
    fee_vault.bump = ctx.bumps.fee_vault;

    if deploy_fee_lamports > 0 {
        let cpi_accounts = anchor_lang::system_program::Transfer {
            from: ctx.accounts.creator.to_account_info(),
            to: ctx.accounts.registry.to_account_info(),
        };
        let cpi_ctx = CpiContext::new(ctx.accounts.system_program.to_account_info(), cpi_accounts);
        anchor_lang::system_program::transfer(cpi_ctx, deploy_fee_lamports)?;
    }

    let agent_signer_seeds: &[&[u8]] = &[
        b"agent",
        agent.creator.as_ref(),
        &agent.id.to_le_bytes(),
        &[agent.bump],
    ];

    let cpi_accounts = MintTo {
        mint: ctx.accounts.agent_token_mint.to_account_info(),
        to: ctx.accounts.creator_agent_token_ata.to_account_info(),
        authority: agent.to_account_info(),
    };
    let cpi_ctx = CpiContext::new_with_signer(
        ctx.accounts.token_program.to_account_info(),
        cpi_accounts,
        &[agent_signer_seeds],
    );
    token::mint_to(cpi_ctx, token_supply)?;

    if initial_deposit_lamports > 0 {
        let cpi_accounts = anchor_lang::system_program::Transfer {
            from: ctx.accounts.creator.to_account_info(),
            to: ctx.accounts.agent_sol_vault.to_account_info(),
        };
        let cpi_ctx = CpiContext::new(ctx.accounts.system_program.to_account_info(), cpi_accounts);
        anchor_lang::system_program::transfer(cpi_ctx, initial_deposit_lamports)?;
        vault_state.balance_lamports = initial_deposit_lamports;
    }

    registry.total_agents = registry
        .total_agents
        .checked_add(1)
        .ok_or(AgentForgeError::ArithmeticOverflow)?;

    // Emit AgentCreated event
    emit!(AgentCreated {
        agent: agent.key(),
        creator: agent.creator,
        id: agent.id,
        token_mint: agent.token_mint,
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

#[event]
pub struct AgentCreated {
    pub agent: Pubkey,
    pub creator: Pubkey,
    pub id: u64,
    pub token_mint: Pubkey,
    pub timestamp: i64,
}
