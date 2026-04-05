use anchor_lang::prelude::*;

declare_id!("AgForGE1111111111111111111111111111111111");

pub mod errors;
pub mod instructions;
pub mod state;

use instructions::*;
use state::*;

#[program]
pub mod agent_forge {
    use super::*;

    pub fn initialize_registry(ctx: Context<InitializeRegistry>, protocol_fee_bps: u16) -> Result<()> {
        let registry = &mut ctx.accounts.registry;
        registry.authority = ctx.accounts.authority.key();
        registry.protocol_fee_bps = protocol_fee_bps;
        registry.total_agents = 0;
        registry.bump = ctx.bumps.registry;
        Ok(())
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
        instructions::create_agent(
            ctx,
            agent_type,
            config_hash,
            name,
            description,
            initial_deposit_lamports,
            token_supply,
            token_price_lamports,
            deploy_fee_lamports,
        )
    }

    pub fn buy_primary_tokens(ctx: Context<BuyPrimaryTokens>, token_amount: u64) -> Result<()> {
        instructions::buy_primary_tokens(ctx, token_amount)
    }

    pub fn execute_action(
        ctx: Context<ExecuteAction>,
        action_data: ActionData,
        intent_hash: [u8; 32],
    ) -> Result<()> {
        instructions::execute_action(ctx, action_data, intent_hash)
    }

    pub fn claim_creator_fees(ctx: Context<ClaimFees>) -> Result<()> {
        instructions::claim_creator_fees(ctx)
    }

    pub fn claim_protocol_fees(ctx: Context<ClaimFees>) -> Result<()> {
        instructions::claim_protocol_fees(ctx)
    }
}

#[derive(Accounts)]
pub struct InitializeRegistry<'info> {
    #[account(
        init,
        payer = authority,
        space = 8 + 32 + 2 + 8 + 1,
        seeds = [b"agent_registry"],
        bump
    )]
    pub registry: Account<'info, AgentRegistry>,

    #[account(mut)]
    pub authority: Signer<'info>,

    pub system_program: Program<'info, System>,
}

#[account]
pub struct AgentRegistry {
    pub authority: Pubkey,
    pub protocol_fee_bps: u16,
    pub total_agents: u64,
    pub bump: u8,
}
