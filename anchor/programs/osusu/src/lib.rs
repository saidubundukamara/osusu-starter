use anchor_lang::prelude::*;

declare_id!("8Q359kueHNzFR18aTqQxXpa6UXmXqYBxypjvhoz3MAp7");

#[program]
pub mod osusu {
    use super::*;

    // --------------------------------------------------------
    // 1. Initialize a new Osusu group
    // --------------------------------------------------------
    pub fn initialize_group(
        ctx: Context<InitializeGroup>,
        members: Vec<Pubkey>, 
        contribution_amount: u64,
    ) -> Result<()> {

        let group = &mut ctx.accounts.group;

        group.authority = ctx.accounts.authority.key();
        group.members = members;
        group.contribution_amount = contribution_amount;
        group.total_contributed = 0;
        group.next_payout_index = 0;

        Ok(())
    }

    // --------------------------------------------------------
    // 2. Members contribute (1 SOL per cycle)
    // --------------------------------------------------------
    pub fn contribute(ctx: Context<Contribute>) -> Result<()> {
        let group = &mut ctx.accounts.group;

        // Check that caller is a member
        require!(
            group.members.contains(&ctx.accounts.member.key()),
            OsusuError::NotMember
        );

        // Transfer SOL to PDA using system program
        let lamports = group.contribution_amount;

        let cpi_context = CpiContext::new(
            ctx.accounts.system_program.to_account_info(),
            anchor_lang::system_program::Transfer {
                from: ctx.accounts.member.to_account_info(),
                to: ctx.accounts.group_vault.to_account_info(),
            },
        );
        anchor_lang::system_program::transfer(cpi_context, lamports)?;

        group.total_contributed += lamports;
        Ok(())
    }

    // --------------------------------------------------------
    // 3. Payout: send the entire pot to the next member
    // --------------------------------------------------------
    pub fn payout(ctx: Context<Payout>) -> Result<()> {
        let group = &ctx.accounts.group;

        let index = group.next_payout_index as usize;
        let payout_pubkey = group.members[index];

        require!(
            payout_pubkey == ctx.accounts.recipient.key(),
            OsusuError::InvalidRecipient
        );

        let amount = ctx.accounts.group_vault.lamports();

        require!(amount > 0, OsusuError::NothingToPayout);

        // Transfer from PDA vault to recipient using CPI with PDA signing
        let group_key = ctx.accounts.group.key();
        let seeds = &[
            b"vault",
            group_key.as_ref(),
            &[ctx.bumps.group_vault],
        ];
        let signer_seeds = &[&seeds[..]];

        let cpi_context = CpiContext::new_with_signer(
            ctx.accounts.system_program.to_account_info(),
            anchor_lang::system_program::Transfer {
                from: ctx.accounts.group_vault.to_account_info(),
                to: ctx.accounts.recipient.to_account_info(),
            },
            signer_seeds,
        );
        anchor_lang::system_program::transfer(cpi_context, amount)?;

        // Move to the next person
        let group = &mut ctx.accounts.group;
        group.next_payout_index = (group.next_payout_index + 1) % group.members.len() as u32;
        group.total_contributed = 0;

        Ok(())
    }
}

// ==========================================================
// ACCOUNTS
// ==========================================================

#[account]
pub struct OsusuGroup {
    pub authority: Pubkey,
    pub members: Vec<Pubkey>,
    pub contribution_amount: u64,
    pub total_contributed: u64,
    pub next_payout_index: u32,
}

#[derive(Accounts)]
pub struct InitializeGroup<'info> {
    #[account(init, payer = authority, space = 8 + 32 + (32*10) + 8 + 8 + 4)]
    pub group: Account<'info, OsusuGroup>,

    /// CHECK: PDA vault for storing SOL
    #[account(
        mut,
        seeds = [b"vault", group.key().as_ref()],
        bump
    )]
    pub group_vault: AccountInfo<'info>,

    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Contribute<'info> {
    #[account(mut)]
    pub member: Signer<'info>,

    #[account(mut)]
    pub group: Account<'info, OsusuGroup>,

    /// CHECK: PDA vault account
    #[account(
        mut,
        seeds = [b"vault", group.key().as_ref()],
        bump
    )]
    pub group_vault: AccountInfo<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Payout<'info> {
    #[account(mut)]
    pub group: Account<'info, OsusuGroup>,

    /// CHECK: PDA vault holding the pot
    #[account(
        mut,
        seeds = [b"vault", group.key().as_ref()],
        bump
    )]
    pub group_vault: AccountInfo<'info>,

    /// CHECK: the person who is supposed to receive next
    #[account(mut)]
    pub recipient: UncheckedAccount<'info>,

    pub authority: Signer<'info>,

    pub system_program: Program<'info, System>,
}

// ==========================================================
// ERRORS
// ==========================================================
#[error_code]
pub enum OsusuError {
    #[msg("You are not a member of this Osusu group.")]
    NotMember,

    #[msg("This person is not the next person in the payout order.")]
    InvalidRecipient,

    #[msg("No SOL in the vault to payout.")]
    NothingToPayout,
}
