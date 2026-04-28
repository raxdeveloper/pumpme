/**
 * Create-profile fallback (off-chain only).
 *
 * In production, the client should call the on-chain `create_profile`
 * Anchor instruction first, get back the token_mint + bonding_curve PDAs,
 * then post here with those addresses to seed Supabase.
 *
 * This route exists so the rest of the app (leaderboard, profile page,
 * leaderboard sub-feed) can be developed against real data without the
 * full on-chain path being live.
 */

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  if (!supabaseAdmin) {
    return NextResponse.json({ error: "supabase not configured" }, { status: 500 });
  }
  const body = await req.json();
  const {
    wallet_pubkey,
    handle,
    display_name,
    symbol,
    category,
    bio,
    x_handle,
    tx_signature,
    token_mint,
  } = body;
  if (!wallet_pubkey || !handle || !symbol || !display_name) {
    return NextResponse.json(
      { error: "missing fields" },
      { status: 400 }
    );
  }

  const { data, error } = await supabaseAdmin
    .from("creators")
    .upsert(
      {
        wallet_pubkey,
        handle,
        display_name,
        symbol,
        category,
        bio,
        x_handle,
        token_mint: token_mint ?? null,
        badge_tier: "Bronze",
        momentum_score: 0,
      },
      { onConflict: "handle" }
    )
    .select()
    .single();

  // Optional: log the on-chain creation tx into the txs table.
  if (data && tx_signature) {
    await supabaseAdmin.from("txs").upsert(
      {
        signature: tx_signature,
        creator_id: data.id,
        kind: "create_profile",
        wallet_pubkey,
        block_time: new Date().toISOString(),
      },
      { onConflict: "signature", ignoreDuplicates: true }
    );
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ creator: data });
}
