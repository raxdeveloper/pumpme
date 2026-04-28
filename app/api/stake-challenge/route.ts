/**
 * POST /api/stake-challenge
 * Body: { challengeId, side: boolean, amountSol: number, wallet: string }
 *
 * Records a YES/NO prediction stake into Supabase `prediction_stakes`
 * and updates the challenge's aggregate stake totals.
 */

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";

export async function POST(req: NextRequest): Promise<NextResponse> {
  if (!supabaseAdmin) {
    return NextResponse.json({ error: "supabase not configured" }, { status: 500 });
  }

  const body = await req.json();
  const { challengeId, side, amountSol, wallet } = body as {
    challengeId: string;
    side: boolean;   // true = YES, false = NO
    amountSol: number;
    wallet: string;
  };

  if (!challengeId || typeof side !== "boolean" || !amountSol || !wallet) {
    return NextResponse.json({ error: "challengeId, side, amountSol, wallet required" }, { status: 400 });
  }
  if (amountSol <= 0 || amountSol > 100) {
    return NextResponse.json({ error: "amountSol must be between 0 and 100" }, { status: 400 });
  }

  // Fetch the challenge to verify it's still active
  const { data: challenge, error: fetchErr } = await supabaseAdmin
    .from("challenges")
    .select("id, status, stake_yes_sol, stake_no_sol, deadline")
    .eq("id", challengeId)
    .single();

  if (fetchErr || !challenge) {
    return NextResponse.json({ error: "Challenge not found" }, { status: 404 });
  }
  if (challenge.status !== "active") {
    return NextResponse.json({ error: "Challenge is no longer active" }, { status: 400 });
  }
  if (new Date(challenge.deadline) < new Date()) {
    return NextResponse.json({ error: "Challenge deadline has passed" }, { status: 400 });
  }

  // Insert the stake record
  const { error: insertErr } = await supabaseAdmin.from("prediction_stakes").insert({
    challenge_id: challengeId,
    staker_pubkey: wallet,
    side,
    amount_sol: amountSol,
    claimed: false,
  });

  if (insertErr) {
    // Upsert-friendly: if already staked, addend
    if (!insertErr.message.includes("duplicate")) {
      return NextResponse.json({ error: insertErr.message }, { status: 400 });
    }
  }

  // Update aggregate totals on the challenge
  const yesTotal = side
    ? (challenge.stake_yes_sol || 0) + amountSol
    : (challenge.stake_yes_sol || 0);
  const noTotal = !side
    ? (challenge.stake_no_sol || 0) + amountSol
    : (challenge.stake_no_sol || 0);

  await supabaseAdmin
    .from("challenges")
    .update({ stake_yes_sol: yesTotal, stake_no_sol: noTotal })
    .eq("id", challengeId);

  return NextResponse.json({
    ok: true,
    side: side ? "YES" : "NO",
    amountSol,
    stake_yes_sol: yesTotal,
    stake_no_sol: noTotal,
  });
}
