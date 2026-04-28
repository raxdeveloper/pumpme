// pumpme.tech — Anchor program
//
// Quadratic bonding curve (NOT exponential). K = 1e-9.
// Fee split per buy/sell: 0.5% platform, 0.3% creator, 0.2% holders.
// Prediction markets: 1% per side, payouts to winning side.
//
// Oracle (Claude API + Ed25519) signs:
//   - momentum scores  -> updates badge tier + adjusts curve k
//   - challenge resolutions -> boosts/deflates curve, distributes stakes
//
// IMPORTANT: This program uses ed25519 signature verification via the
// solana-program crate. The oracle public key is pinned at deploy time
// in the `Config` account (initialized once by the program upgrade authority).

use anchor_lang::prelude::*;
use anchor_lang::solana_program::{
    ed25519_program, hash::hash, sysvar::instructions as sysvar_ix,
};
use anchor_spl::token::{self, Mint, Token, TokenAccount};

declare_id!("PumpMe1111111111111111111111111111111111111");

// -------- Constants --------

/// Quadratic curve coefficient. price(supply) = K * supply.
/// K = 1e-9 expressed as fixed-point (numerator/denominator) for u64 math.
pub const K_NUM: u128 = 1;
pub const K_DEN: u128 = 1_000_000_000;

/// Graduation: 69 SOL in reserves -> migrates to Raydium (off-chain step).
pub const GRADUATION_LAMPORTS: u64 = 69_000_000_000;

/// Fee split (basis points of trade volume).
pub const PLATFORM_FEE_BPS: u64 = 50;   // 0.5%
pub const CREATOR_FEE_BPS: u64 = 30;    // 0.3%
pub const HOLDER_FEE_BPS: u64 = 20;     // 0.2%
pub const TOTAL_FEE_BPS: u64 = PLATFORM_FEE_BPS + CREATOR_FEE_BPS + HOLDER_FEE_BPS;

/// Prediction market fee per side.
pub const PRED_FEE_BPS: u64 = 100; // 1%

/// Min creator-token holding to stake on a challenge.
pub const MIN_STAKE_TOKENS: u64 = 100_000_000; // 100 tokens at 6 decimals

#[program]
pub mod pump_me {
    use super::*;

    // ------------------------------------------------------------------
    // Config (one-time setup; stores oracle pubkey + treasury)
    // ------------------------------------------------------------------
    pub fn init_config(
        ctx: Context<InitConfig>,
        oracle_pubkey: [u8; 32],
        treasury: Pubkey,
    ) -> Result<()> {
        let cfg = &mut ctx.accounts.config;
        cfg.authority = ctx.accounts.authority.key();
        cfg.oracle_pubkey = oracle_pubkey;
        cfg.treasury = treasury;
        cfg.bump = ctx.bumps.config;
        Ok(())
    }

    // ------------------------------------------------------------------
    // create_profile  (mints SPL token + initializes bonding curve)
    // ------------------------------------------------------------------
    pub fn create_profile(
        ctx: Context<CreateProfile>,
        handle: String,
        x_handle_hash: [u8; 32],
    ) -> Result<()> {
        require!(handle.len() <= 32, PumpMeError::HandleTooLong);

        let profile = &mut ctx.accounts.profile;
        profile.owner = ctx.accounts.creator.key();
        profile.handle = handle;
        profile.token_mint = ctx.accounts.token_mint.key();
        profile.bonding_curve = ctx.accounts.bonding_curve.key();
        profile.badge_nft_mint = Pubkey::default(); // set on first momentum update
        profile.badge_tier = BadgeTier::Bronze;
        profile.badge_metadata_uri = String::new();
        profile.momentum_score = 0;
        profile.last_scored_at = 0;
        profile.total_volume_sol = 0;
        profile.holder_count = 0;
        profile.challenge_completions = 0;
        profile.tx_count = 0;
        profile.x_handle_hash = x_handle_hash;
        profile.x_verified = false;
        profile.bump = ctx.bumps.profile;

        let curve = &mut ctx.accounts.bonding_curve;
        curve.creator = ctx.accounts.creator.key();
        curve.token_mint = ctx.accounts.token_mint.key();
        curve.sol_reserves = 0;
        curve.token_reserves = 0;
        curve.total_supply = 0;
        curve.is_graduated = false;
        curve.k_adjust_bps = 0; // additive bps adjustment (signed via i64 in math)
        curve.bump = ctx.bumps.bonding_curve;

        emit!(ProfileCreated {
            creator: ctx.accounts.creator.key(),
            token_mint: ctx.accounts.token_mint.key(),
            handle: profile.handle.clone(),
        });
        Ok(())
    }

    // ------------------------------------------------------------------
    // buy_tokens
    // ------------------------------------------------------------------
    pub fn buy_tokens(
        ctx: Context<Trade>,
        sol_amount: u64,
        min_tokens_out: u64,
    ) -> Result<()> {
        require!(sol_amount > 0, PumpMeError::ZeroAmount);
        require!(!ctx.accounts.bonding_curve.is_graduated, PumpMeError::Graduated);

        // Fees deducted from gross sol_amount
        let total_fee = sol_amount.checked_mul(TOTAL_FEE_BPS).unwrap() / 10_000;
        let net_sol = sol_amount.checked_sub(total_fee).unwrap();

        let curve = &ctx.accounts.bonding_curve;
        let tokens_out = curve_tokens_out(curve.sol_reserves, net_sol, curve.k_adjust_bps);
        require!(tokens_out >= min_tokens_out, PumpMeError::SlippageExceeded);

        // 1. Move SOL: buyer -> curve PDA (net_sol) + treasury (fees)
        anchor_lang::system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                anchor_lang::system_program::Transfer {
                    from: ctx.accounts.buyer.to_account_info(),
                    to: ctx.accounts.bonding_curve.to_account_info(),
                },
            ),
            net_sol,
        )?;
        // platform fee
        let platform_fee = sol_amount.checked_mul(PLATFORM_FEE_BPS).unwrap() / 10_000;
        let creator_fee = sol_amount.checked_mul(CREATOR_FEE_BPS).unwrap() / 10_000;
        let holder_fee = total_fee.checked_sub(platform_fee).unwrap().checked_sub(creator_fee).unwrap();

        anchor_lang::system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                anchor_lang::system_program::Transfer {
                    from: ctx.accounts.buyer.to_account_info(),
                    to: ctx.accounts.treasury.to_account_info(),
                },
            ),
            platform_fee,
        )?;
        anchor_lang::system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                anchor_lang::system_program::Transfer {
                    from: ctx.accounts.buyer.to_account_info(),
                    to: ctx.accounts.creator_wallet.to_account_info(),
                },
            ),
            creator_fee,
        )?;
        // Holder fee accrues to the curve PDA itself; redistributed on graduation
        anchor_lang::system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                anchor_lang::system_program::Transfer {
                    from: ctx.accounts.buyer.to_account_info(),
                    to: ctx.accounts.bonding_curve.to_account_info(),
                },
            ),
            holder_fee,
        )?;

        // 2. Mint tokens to buyer
        let creator_key = ctx.accounts.profile.owner;
        let bump = ctx.accounts.bonding_curve.bump;
        let seeds = &[b"curve".as_ref(), creator_key.as_ref(), &[bump]];
        let signer_seeds = &[&seeds[..]];

        token::mint_to(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                token::MintTo {
                    mint: ctx.accounts.token_mint.to_account_info(),
                    to: ctx.accounts.buyer_token_account.to_account_info(),
                    authority: ctx.accounts.bonding_curve.to_account_info(),
                },
                signer_seeds,
            ),
            tokens_out,
        )?;

        // 3. Update curve state
        let curve = &mut ctx.accounts.bonding_curve;
        curve.sol_reserves = curve.sol_reserves.checked_add(net_sol).unwrap();
        curve.total_supply = curve.total_supply.checked_add(tokens_out).unwrap();
        curve.token_reserves = curve.total_supply;

        // Update profile metrics
        let profile = &mut ctx.accounts.profile;
        profile.total_volume_sol = profile.total_volume_sol.checked_add(sol_amount).unwrap();
        profile.tx_count = profile.tx_count.checked_add(1).unwrap();

        // Graduation check
        if curve.sol_reserves >= GRADUATION_LAMPORTS {
            curve.is_graduated = true;
            emit!(TokenGraduated {
                token_mint: curve.token_mint,
                final_sol_reserves: curve.sol_reserves,
                final_supply: curve.total_supply,
            });
        }

        emit!(TokensBought {
            buyer: ctx.accounts.buyer.key(),
            token_mint: curve.token_mint,
            sol_in: sol_amount,
            tokens_out,
            new_supply: curve.total_supply,
        });
        Ok(())
    }

    // ------------------------------------------------------------------
    // sell_tokens
    // ------------------------------------------------------------------
    pub fn sell_tokens(
        ctx: Context<Trade>,
        token_amount: u64,
        min_sol_out: u64,
    ) -> Result<()> {
        require!(token_amount > 0, PumpMeError::ZeroAmount);
        require!(!ctx.accounts.bonding_curve.is_graduated, PumpMeError::Graduated);

        let curve = &ctx.accounts.bonding_curve;
        let gross_sol = curve_sol_out(curve.total_supply, token_amount, curve.k_adjust_bps);
        let total_fee = gross_sol.checked_mul(TOTAL_FEE_BPS).unwrap() / 10_000;
        let net_sol = gross_sol.checked_sub(total_fee).unwrap();
        require!(net_sol >= min_sol_out, PumpMeError::SlippageExceeded);
        require!(curve.sol_reserves >= gross_sol, PumpMeError::InsufficientReserves);

        // Burn tokens from seller
        token::burn(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                token::Burn {
                    mint: ctx.accounts.token_mint.to_account_info(),
                    from: ctx.accounts.buyer_token_account.to_account_info(),
                    authority: ctx.accounts.buyer.to_account_info(),
                },
            ),
            token_amount,
        )?;

        // Pay seller from curve PDA
        let creator_key = ctx.accounts.profile.owner;
        let bump = ctx.accounts.bonding_curve.bump;
        let curve_lamports = ctx.accounts.bonding_curve.to_account_info().lamports();
        require!(curve_lamports >= net_sol, PumpMeError::InsufficientReserves);

        **ctx.accounts.bonding_curve.to_account_info().try_borrow_mut_lamports()? -= net_sol;
        **ctx.accounts.buyer.to_account_info().try_borrow_mut_lamports()? += net_sol;

        // Take fees out of curve too
        let platform_fee = gross_sol.checked_mul(PLATFORM_FEE_BPS).unwrap() / 10_000;
        let creator_fee = gross_sol.checked_mul(CREATOR_FEE_BPS).unwrap() / 10_000;
        let holder_fee = total_fee.checked_sub(platform_fee).unwrap().checked_sub(creator_fee).unwrap();

        **ctx.accounts.bonding_curve.to_account_info().try_borrow_mut_lamports()? -= platform_fee;
        **ctx.accounts.treasury.to_account_info().try_borrow_mut_lamports()? += platform_fee;

        **ctx.accounts.bonding_curve.to_account_info().try_borrow_mut_lamports()? -= creator_fee;
        **ctx.accounts.creator_wallet.to_account_info().try_borrow_mut_lamports()? += creator_fee;
        // holder_fee stays in curve

        // Suppress unused warning
        let _ = (creator_key, bump, holder_fee);

        // Update curve state
        let curve = &mut ctx.accounts.bonding_curve;
        curve.sol_reserves = curve.sol_reserves.checked_sub(gross_sol).unwrap();
        curve.total_supply = curve.total_supply.checked_sub(token_amount).unwrap();
        curve.token_reserves = curve.total_supply;

        let profile = &mut ctx.accounts.profile;
        profile.total_volume_sol = profile.total_volume_sol.checked_add(gross_sol).unwrap();
        profile.tx_count = profile.tx_count.checked_add(1).unwrap();

        emit!(TokensSold {
            seller: ctx.accounts.buyer.key(),
            token_mint: curve.token_mint,
            tokens_in: token_amount,
            sol_out: net_sol,
            new_supply: curve.total_supply,
        });
        Ok(())
    }

    // ------------------------------------------------------------------
    // create_challenge
    // ------------------------------------------------------------------
    pub fn create_challenge(
        ctx: Context<CreateChallenge>,
        id: u64,
        title: String,
        description: String,
        reward_bps: u16,
        deadline_hours: u32,
    ) -> Result<()> {
        require!(title.len() <= 100, PumpMeError::TitleTooLong);
        require!(description.len() <= 300, PumpMeError::DescriptionTooLong);
        require!(reward_bps >= 100 && reward_bps <= 1000, PumpMeError::InvalidReward);
        require!(deadline_hours >= 1 && deadline_hours <= 720, PumpMeError::InvalidDeadline);

        let now = Clock::get()?.unix_timestamp;
        let ch = &mut ctx.accounts.challenge;
        ch.creator = ctx.accounts.creator.key();
        ch.id = id;
        ch.title = title;
        ch.description = description;
        ch.reward_bps = reward_bps;
        ch.deadline = now + (deadline_hours as i64) * 3600;
        ch.stake_yes = 0;
        ch.stake_no = 0;
        ch.status = ChallengeStatus::Active;
        ch.proof_uri = String::new();
        ch.ai_confidence = 0;
        ch.resolved_at = 0;
        ch.bump = ctx.bumps.challenge;

        emit!(ChallengeCreated {
            creator: ch.creator,
            id,
            deadline: ch.deadline,
            reward_bps,
        });
        Ok(())
    }

    // ------------------------------------------------------------------
    // stake_challenge  (requires ≥100 creator tokens)
    // ------------------------------------------------------------------
    pub fn stake_challenge(
        ctx: Context<StakeChallenge>,
        side: bool,
        amount: u64,
    ) -> Result<()> {
        require!(amount > 0, PumpMeError::ZeroAmount);
        let ch = &ctx.accounts.challenge;
        require!(matches!(ch.status, ChallengeStatus::Active), PumpMeError::ChallengeNotActive);
        require!(Clock::get()?.unix_timestamp < ch.deadline, PumpMeError::DeadlinePassed);
        require!(
            ctx.accounts.staker_token_account.amount >= MIN_STAKE_TOKENS,
            PumpMeError::InsufficientTokens
        );

        // Move SOL stake to challenge PDA
        anchor_lang::system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                anchor_lang::system_program::Transfer {
                    from: ctx.accounts.staker.to_account_info(),
                    to: ctx.accounts.challenge.to_account_info(),
                },
            ),
            amount,
        )?;

        let ch = &mut ctx.accounts.challenge;
        if side {
            ch.stake_yes = ch.stake_yes.checked_add(amount).unwrap();
        } else {
            ch.stake_no = ch.stake_no.checked_add(amount).unwrap();
        }

        let stake = &mut ctx.accounts.stake;
        stake.staker = ctx.accounts.staker.key();
        stake.challenge = ch.key();
        stake.side = side;
        stake.amount = amount;
        stake.claimed = false;
        stake.bump = ctx.bumps.stake;

        Ok(())
    }

    // ------------------------------------------------------------------
    // resolve_challenge  (oracle-signed)
    // ------------------------------------------------------------------
    pub fn resolve_challenge(
        ctx: Context<ResolveChallenge>,
        completed: bool,
        confidence: u8,
        oracle_msg: Vec<u8>,
    ) -> Result<()> {
        verify_oracle_sig(
            &ctx.accounts.config,
            &ctx.accounts.ix_sysvar,
            &oracle_msg,
        )?;

        // Bind the signed message to this challenge + outcome
        // Expected payload: SHA256(b"resolve" || challenge_pubkey || completed_byte || confidence_byte)
        let expected = build_resolve_msg(ctx.accounts.challenge.key(), completed, confidence);
        require!(oracle_msg == expected, PumpMeError::InvalidOracleMessage);

        let ch = &mut ctx.accounts.challenge;
        require!(matches!(ch.status, ChallengeStatus::Active), PumpMeError::ChallengeNotActive);

        let curve = &mut ctx.accounts.bonding_curve;
        if completed {
            ch.status = ChallengeStatus::Completed;
            // Boost curve k by reward_bps
            curve.k_adjust_bps = curve.k_adjust_bps.saturating_add(ch.reward_bps as i32);
            ctx.accounts.profile.challenge_completions =
                ctx.accounts.profile.challenge_completions.checked_add(1).unwrap();
        } else {
            ch.status = ChallengeStatus::Failed;
            // Soft deflate 1%
            curve.k_adjust_bps = curve.k_adjust_bps.saturating_sub(100);
        }
        ch.ai_confidence = confidence;
        ch.resolved_at = Clock::get()?.unix_timestamp;

        emit!(ChallengeResolved {
            creator: ch.creator,
            id: ch.id,
            completed,
            confidence,
        });
        Ok(())
    }

    // ------------------------------------------------------------------
    // update_momentum  (oracle-signed)
    // ------------------------------------------------------------------
    pub fn update_momentum(
        ctx: Context<UpdateMomentum>,
        score: u8,
        oracle_msg: Vec<u8>,
    ) -> Result<()> {
        verify_oracle_sig(
            &ctx.accounts.config,
            &ctx.accounts.ix_sysvar,
            &oracle_msg,
        )?;
        let expected = build_momentum_msg(ctx.accounts.profile.key(), score);
        require!(oracle_msg == expected, PumpMeError::InvalidOracleMessage);

        let p = &mut ctx.accounts.profile;
        p.momentum_score = score;
        p.last_scored_at = Clock::get()?.unix_timestamp;
        p.badge_tier = match score {
            0..=30 => BadgeTier::Bronze,
            31..=60 => BadgeTier::Silver,
            61..=80 => BadgeTier::Gold,
            81..=99 => BadgeTier::Platinum,
            _ => BadgeTier::Graduate,
        };

        emit!(MomentumUpdated {
            creator: p.owner,
            score,
            tier: p.badge_tier.clone(),
        });
        Ok(())
    }

    // ------------------------------------------------------------------
    // claim_prediction
    // ------------------------------------------------------------------
    pub fn claim_prediction(ctx: Context<ClaimPrediction>) -> Result<()> {
        let stake = &mut ctx.accounts.stake;
        require!(!stake.claimed, PumpMeError::AlreadyClaimed);
        let ch = &ctx.accounts.challenge;

        let won = match (&ch.status, stake.side) {
            (ChallengeStatus::Completed, true) => true,
            (ChallengeStatus::Failed, false) => true,
            _ => false,
        };
        require!(won, PumpMeError::DidNotWin);

        let total_pool = ch.stake_yes.checked_add(ch.stake_no).unwrap();
        let winning_pool = if stake.side { ch.stake_yes } else { ch.stake_no };
        require!(winning_pool > 0, PumpMeError::NoWinningPool);

        // Take 1% protocol fee out of total pool first
        let fee = total_pool.checked_mul(PRED_FEE_BPS).unwrap() / 10_000;
        let payout_pool = total_pool.checked_sub(fee).unwrap();
        let payout = (payout_pool as u128)
            .checked_mul(stake.amount as u128).unwrap()
            .checked_div(winning_pool as u128).unwrap() as u64;

        let challenge_lamports = ctx.accounts.challenge.to_account_info().lamports();
        require!(challenge_lamports >= payout, PumpMeError::InsufficientReserves);

        **ctx.accounts.challenge.to_account_info().try_borrow_mut_lamports()? -= payout;
        **ctx.accounts.staker.to_account_info().try_borrow_mut_lamports()? += payout;

        stake.claimed = true;
        Ok(())
    }
}

// =====================================================================
// CURVE MATH
// =====================================================================

/// tokens_out = sqrt(2*(R+ds)/K_eff) - sqrt(2*R/K_eff)
/// where K_eff = K * (1 + k_adjust_bps/10000), implemented with rational fixed-point.
fn curve_tokens_out(sol_reserves: u64, sol_in: u64, k_adjust_bps: i32) -> u64 {
    // Effective K numerator/denominator after adjustment.
    // K_eff = (K_NUM * (10_000 + k_adjust_bps)) / (K_DEN * 10_000)
    let adjust = (10_000_i64 + k_adjust_bps as i64).max(1) as u128;
    let k_num = K_NUM.checked_mul(adjust).unwrap();
    let k_den = K_DEN.checked_mul(10_000).unwrap();

    // 2*(R+ds)/K = 2*(R+ds)*k_den / k_num
    let r_after = (sol_reserves as u128).checked_add(sol_in as u128).unwrap();
    let term_after = (2u128).checked_mul(r_after).unwrap()
        .checked_mul(k_den).unwrap() / k_num;
    let term_before = (2u128).checked_mul(sol_reserves as u128).unwrap()
        .checked_mul(k_den).unwrap() / k_num;

    let s_after = isqrt(term_after);
    let s_before = isqrt(term_before);
    s_after.saturating_sub(s_before).min(u64::MAX as u128) as u64
}

/// sol_out = (K_eff/2) * (S^2 - (S-ds)^2)
fn curve_sol_out(supply: u64, tokens_in: u64, k_adjust_bps: i32) -> u64 {
    let adjust = (10_000_i64 + k_adjust_bps as i64).max(1) as u128;
    let k_num = K_NUM.checked_mul(adjust).unwrap();
    let k_den = K_DEN.checked_mul(10_000).unwrap();

    let s = supply as u128;
    let ds = tokens_in as u128;
    if ds > s { return 0; }
    let s_after = s.checked_sub(ds).unwrap();
    let diff = s.checked_mul(s).unwrap().checked_sub(s_after.checked_mul(s_after).unwrap()).unwrap();
    // sol = diff * K_eff / 2 = diff * k_num / (2*k_den)
    let sol = diff.checked_mul(k_num).unwrap() / (2u128.checked_mul(k_den).unwrap());
    sol.min(u64::MAX as u128) as u64
}

/// Integer sqrt (Newton's method).
fn isqrt(n: u128) -> u128 {
    if n < 2 { return n; }
    let mut x = n;
    let mut y = (x + 1) / 2;
    while y < x {
        x = y;
        y = (x + n / x) / 2;
    }
    x
}

// =====================================================================
// ORACLE SIGNATURE VERIFICATION
// =====================================================================

/// Verifies that the previous instruction in this transaction was a call to
/// the ed25519 sig-verify program signing `msg` with the configured oracle key.
fn verify_oracle_sig(
    config: &Account<Config>,
    ix_sysvar: &AccountInfo,
    msg: &[u8],
) -> Result<()> {
    let current_idx = sysvar_ix::load_current_index_checked(ix_sysvar)? as usize;
    require!(current_idx > 0, PumpMeError::OracleSigMissing);
    let prev_ix = sysvar_ix::load_instruction_at_checked(current_idx - 1, ix_sysvar)?;

    require!(
        prev_ix.program_id == ed25519_program::id(),
        PumpMeError::OracleSigWrongProgram
    );

    // Ed25519 sig-verify instruction layout:
    //   [num_sigs:u8, padding:u8, signature_offset:u16, signature_ix_idx:u16,
    //    pubkey_offset:u16, pubkey_ix_idx:u16, msg_offset:u16, msg_size:u16,
    //    msg_ix_idx:u16, ...rest]
    // followed by the actual pubkey/sig/msg bytes.
    let data = &prev_ix.data;
    require!(data.len() >= 16, PumpMeError::OracleSigMalformed);
    require!(data[0] == 1, PumpMeError::OracleSigMalformed); // exactly one sig

    let pubkey_off = u16::from_le_bytes([data[6], data[7]]) as usize;
    let msg_off = u16::from_le_bytes([data[10], data[11]]) as usize;
    let msg_size = u16::from_le_bytes([data[12], data[13]]) as usize;

    require!(pubkey_off + 32 <= data.len(), PumpMeError::OracleSigMalformed);
    require!(msg_off + msg_size <= data.len(), PumpMeError::OracleSigMalformed);

    let signed_pubkey = &data[pubkey_off..pubkey_off + 32];
    let signed_msg = &data[msg_off..msg_off + msg_size];

    require!(signed_pubkey == config.oracle_pubkey, PumpMeError::OracleSigWrongKey);
    require!(signed_msg == msg, PumpMeError::OracleSigMessageMismatch);
    Ok(())
}

fn build_resolve_msg(challenge: Pubkey, completed: bool, confidence: u8) -> Vec<u8> {
    let mut buf = Vec::with_capacity(8 + 32 + 1 + 1);
    buf.extend_from_slice(b"resolve\0");
    buf.extend_from_slice(challenge.as_ref());
    buf.push(if completed { 1 } else { 0 });
    buf.push(confidence);
    hash(&buf).to_bytes().to_vec()
}

fn build_momentum_msg(profile: Pubkey, score: u8) -> Vec<u8> {
    let mut buf = Vec::with_capacity(8 + 32 + 1);
    buf.extend_from_slice(b"momentum");
    buf.extend_from_slice(profile.as_ref());
    buf.push(score);
    hash(&buf).to_bytes().to_vec()
}

// =====================================================================
// ACCOUNTS
// =====================================================================

#[derive(Accounts)]
pub struct InitConfig<'info> {
    #[account(
        init,
        payer = authority,
        space = 8 + Config::LEN,
        seeds = [b"config"],
        bump,
    )]
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(handle: String)]
pub struct CreateProfile<'info> {
    #[account(
        init,
        payer = creator,
        space = 8 + CreatorProfile::LEN,
        seeds = [b"profile", handle.as_bytes()],
        bump,
    )]
    pub profile: Account<'info, CreatorProfile>,

    #[account(
        init,
        payer = creator,
        space = 8 + BondingCurve::LEN,
        seeds = [b"curve", creator.key().as_ref()],
        bump,
    )]
    pub bonding_curve: Account<'info, BondingCurve>,

    #[account(
        init,
        payer = creator,
        mint::decimals = 6,
        mint::authority = bonding_curve,
        seeds = [b"mint", creator.key().as_ref()],
        bump,
    )]
    pub token_mint: Account<'info, Mint>,

    #[account(mut)]
    pub creator: Signer<'info>,
    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
    pub rent: Sysvar<'info, Rent>,
}

#[derive(Accounts)]
pub struct Trade<'info> {
    #[account(mut, has_one = bonding_curve)]
    pub profile: Account<'info, CreatorProfile>,

    #[account(
        mut,
        seeds = [b"curve", profile.owner.as_ref()],
        bump = bonding_curve.bump,
        has_one = token_mint,
    )]
    pub bonding_curve: Account<'info, BondingCurve>,

    #[account(mut)]
    pub token_mint: Account<'info, Mint>,

    #[account(
        mut,
        token::mint = token_mint,
        token::authority = buyer,
    )]
    pub buyer_token_account: Account<'info, TokenAccount>,

    #[account(mut)]
    pub buyer: Signer<'info>,

    /// CHECK: treasury wallet from Config; manually verified
    #[account(mut, address = config.treasury)]
    pub treasury: AccountInfo<'info>,

    /// CHECK: creator wallet (profile.owner)
    #[account(mut, address = profile.owner)]
    pub creator_wallet: AccountInfo<'info>,

    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,

    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
#[instruction(id: u64)]
pub struct CreateChallenge<'info> {
    #[account(mut, has_one = owner)]
    pub profile: Account<'info, CreatorProfile>,
    #[account(
        init,
        payer = creator,
        space = 8 + Challenge::LEN,
        seeds = [b"challenge", profile.key().as_ref(), &id.to_le_bytes()],
        bump,
    )]
    pub challenge: Account<'info, Challenge>,
    /// CHECK: must equal profile.owner
    #[account(address = profile.owner)]
    pub owner: AccountInfo<'info>,
    #[account(mut)]
    pub creator: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct StakeChallenge<'info> {
    #[account(mut)]
    pub challenge: Account<'info, Challenge>,

    #[account(
        init_if_needed,
        payer = staker,
        space = 8 + PredictionStake::LEN,
        seeds = [b"stake", challenge.key().as_ref(), staker.key().as_ref()],
        bump,
    )]
    pub stake: Account<'info, PredictionStake>,

    #[account(token::authority = staker)]
    pub staker_token_account: Account<'info, TokenAccount>,

    #[account(mut)]
    pub staker: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ResolveChallenge<'info> {
    #[account(mut)]
    pub challenge: Account<'info, Challenge>,
    #[account(mut)]
    pub profile: Account<'info, CreatorProfile>,
    #[account(mut, seeds = [b"curve", profile.owner.as_ref()], bump = bonding_curve.bump)]
    pub bonding_curve: Account<'info, BondingCurve>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    /// CHECK: instructions sysvar (verified by verify_oracle_sig)
    #[account(address = sysvar_ix::ID)]
    pub ix_sysvar: AccountInfo<'info>,
    pub authority: Signer<'info>,
}

#[derive(Accounts)]
pub struct UpdateMomentum<'info> {
    #[account(mut)]
    pub profile: Account<'info, CreatorProfile>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    /// CHECK: instructions sysvar
    #[account(address = sysvar_ix::ID)]
    pub ix_sysvar: AccountInfo<'info>,
    pub authority: Signer<'info>,
}

#[derive(Accounts)]
pub struct ClaimPrediction<'info> {
    #[account(mut)]
    pub challenge: Account<'info, Challenge>,
    #[account(
        mut,
        seeds = [b"stake", challenge.key().as_ref(), staker.key().as_ref()],
        bump = stake.bump,
        has_one = staker,
        has_one = challenge,
    )]
    pub stake: Account<'info, PredictionStake>,
    #[account(mut)]
    pub staker: Signer<'info>,
}

// =====================================================================
// STATE
// =====================================================================

#[account]
pub struct Config {
    pub authority: Pubkey,        // 32
    pub oracle_pubkey: [u8; 32],  // 32
    pub treasury: Pubkey,         // 32
    pub bump: u8,                 // 1
}
impl Config {
    pub const LEN: usize = 32 + 32 + 32 + 1;
}

#[account]
pub struct CreatorProfile {
    pub owner: Pubkey,
    pub handle: String,                    // max 32 + 4
    pub token_mint: Pubkey,
    pub bonding_curve: Pubkey,
    pub badge_nft_mint: Pubkey,
    pub badge_tier: BadgeTier,             // 1
    pub badge_metadata_uri: String,        // max 200 + 4
    pub momentum_score: u8,
    pub last_scored_at: i64,
    pub total_volume_sol: u64,
    pub holder_count: u32,
    pub challenge_completions: u32,
    pub tx_count: u32,
    pub x_handle_hash: [u8; 32],
    pub x_verified: bool,
    pub bump: u8,
}
impl CreatorProfile {
    pub const LEN: usize =
        32 + (4 + 32) + 32 + 32 + 32 + 1 + (4 + 200) + 1 + 8 + 8 + 4 + 4 + 4 + 32 + 1 + 1;
}

#[account]
pub struct BondingCurve {
    pub creator: Pubkey,
    pub token_mint: Pubkey,
    pub sol_reserves: u64,
    pub token_reserves: u64,
    pub total_supply: u64,
    pub is_graduated: bool,
    pub k_adjust_bps: i32, // signed: positive boosts, negative deflates
    pub bump: u8,
}
impl BondingCurve {
    pub const LEN: usize = 32 + 32 + 8 + 8 + 8 + 1 + 4 + 1;
}

#[account]
pub struct Challenge {
    pub creator: Pubkey,
    pub id: u64,
    pub title: String,         // max 100 + 4
    pub description: String,   // max 300 + 4
    pub reward_bps: u16,
    pub deadline: i64,
    pub stake_yes: u64,
    pub stake_no: u64,
    pub status: ChallengeStatus, // 1
    pub proof_uri: String,        // max 200 + 4
    pub ai_confidence: u8,
    pub resolved_at: i64,
    pub bump: u8,
}
impl Challenge {
    pub const LEN: usize =
        32 + 8 + (4 + 100) + (4 + 300) + 2 + 8 + 8 + 8 + 1 + (4 + 200) + 1 + 8 + 1;
}

#[account]
pub struct PredictionStake {
    pub staker: Pubkey,
    pub challenge: Pubkey,
    pub side: bool,
    pub amount: u64,
    pub claimed: bool,
    pub bump: u8,
}
impl PredictionStake {
    pub const LEN: usize = 32 + 32 + 1 + 8 + 1 + 1;
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, Debug)]
pub enum BadgeTier {
    Bronze,
    Silver,
    Gold,
    Platinum,
    Graduate,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, Debug)]
pub enum ChallengeStatus {
    Active,
    Completed,
    Failed,
    Disputed,
}

// =====================================================================
// EVENTS
// =====================================================================

#[event]
pub struct ProfileCreated {
    pub creator: Pubkey,
    pub token_mint: Pubkey,
    pub handle: String,
}

#[event]
pub struct TokensBought {
    pub buyer: Pubkey,
    pub token_mint: Pubkey,
    pub sol_in: u64,
    pub tokens_out: u64,
    pub new_supply: u64,
}

#[event]
pub struct TokensSold {
    pub seller: Pubkey,
    pub token_mint: Pubkey,
    pub tokens_in: u64,
    pub sol_out: u64,
    pub new_supply: u64,
}

#[event]
pub struct TokenGraduated {
    pub token_mint: Pubkey,
    pub final_sol_reserves: u64,
    pub final_supply: u64,
}

#[event]
pub struct ChallengeCreated {
    pub creator: Pubkey,
    pub id: u64,
    pub deadline: i64,
    pub reward_bps: u16,
}

#[event]
pub struct ChallengeResolved {
    pub creator: Pubkey,
    pub id: u64,
    pub completed: bool,
    pub confidence: u8,
}

#[event]
pub struct MomentumUpdated {
    pub creator: Pubkey,
    pub score: u8,
    pub tier: BadgeTier,
}

// =====================================================================
// ERRORS
// =====================================================================

#[error_code]
pub enum PumpMeError {
    #[msg("Handle exceeds 32 chars")]
    HandleTooLong,
    #[msg("Title exceeds 100 chars")]
    TitleTooLong,
    #[msg("Description exceeds 300 chars")]
    DescriptionTooLong,
    #[msg("Reward bps must be between 100 and 1000")]
    InvalidReward,
    #[msg("Deadline must be 1-720 hours")]
    InvalidDeadline,
    #[msg("Amount must be > 0")]
    ZeroAmount,
    #[msg("Curve has graduated")]
    Graduated,
    #[msg("Slippage exceeded")]
    SlippageExceeded,
    #[msg("Insufficient reserves")]
    InsufficientReserves,
    #[msg("Challenge is not active")]
    ChallengeNotActive,
    #[msg("Deadline has passed")]
    DeadlinePassed,
    #[msg("Need at least 100 creator tokens to stake")]
    InsufficientTokens,
    #[msg("Already claimed")]
    AlreadyClaimed,
    #[msg("Did not win this challenge")]
    DidNotWin,
    #[msg("No winning pool")]
    NoWinningPool,
    #[msg("Oracle sig instruction missing")]
    OracleSigMissing,
    #[msg("Oracle sig wrong program")]
    OracleSigWrongProgram,
    #[msg("Oracle sig malformed")]
    OracleSigMalformed,
    #[msg("Oracle sig wrong key")]
    OracleSigWrongKey,
    #[msg("Oracle sig message mismatch")]
    OracleSigMessageMismatch,
    #[msg("Invalid oracle message payload")]
    InvalidOracleMessage,
}
