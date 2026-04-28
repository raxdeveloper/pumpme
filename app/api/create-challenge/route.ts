/**
 * POST /api/create-challenge
 * Body: { creatorHandle, wallet, title, description, rewardBps, deadlineHours }
 *
 * Creator launches a new prediction market challenge.
 * Validates the creator owns the handle (wallet match), inserts into `challenges`.
 */

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";

export async function POST(req: NextRequest): Promise<NextResponse> {
  if (!supabaseAdmin) {
    return NextResponse.json({ error: "supabase not configured" }, { status: 500 });
  }

  const body = await req.json();
  const { creatorHandle, wallet, title, description, rewardBps, deadlineHours } = body as {
    creatorHandle: string;
    wallet: string;
    title: string;
    description?: string;
    rewardBps: number;      // 100 = 1% curve boost on completion
    deadlineHours: number;  // 24, 48, 72, 168 (1 week)
  };

  if (!creatorHandle || !wallet || !title || !rewardBps || !deadlineHours) {
    return NextResponse.json(
      { error: "creatorHandle, wallet, title, rewardBps, deadlineHours required" },
      { status: 400 }
    );
  }
  if (rewardBps < 50 || rewardBps > 1000) {
    return NextResponse.json({ error: "rewardBps must be 50–1000" }, { status: 400 });
  }
  if (![24, 48, 72, 168].includes(deadlineHours)) {
    return NextResponse.json({ error: "deadlineHours must be 24, 48, 72, or 168" }, { status: 400 });
  }
  if (title.length > 160) {
    return NextResponse.json({ error: "title max 160 chars" }, { status: 400 });
  }

  // Verify the wallet owns this creator handle
  const { data: creator, error: fetchErr } = await supabaseAdmin
    .from("creators")
    .select("id, wallet_pubkey")
    .eq("handle", creatorHandle)
    .single();

  if (fetchErr || !creator) {
    return NextResponse.json({ error: "Creator not found" }, { status: 404 });
  }
  if (creator.wallet_pubkey !== wallet) {
    return NextResponse.json({ error: "Wallet does not own this handle" }, { status: 403 });
  }

  // Count existing active challenges (cap at 3 concurrent)
  const { count } = await supabaseAdmin
    .from("challenges")
    .select("id", { count: "exact", head: true })
    .eq("creator_id", creator.id)
    .eq("status", "active");

  if ((count ?? 0) >= 3) {
    return NextResponse.json({ error: "Max 3 active challenges at once" }, { status: 400 });
  }

  const deadline = new Date(Date.now() + deadlineHours * 3_600_000).toISOString();

  const { data: challenge, error: insertErr } = await supabaseAdmin
    .from("challenges")
    .insert({
      creator_id: creator.id,
      title,
      description: description ?? null,
      reward_bps: rewardBps,
      deadline,
      status: "active",
      stake_yes_sol: 0,
      stake_no_sol: 0,
    })
    .select()
    .single();

  if (insertErr) {
    return NextResponse.json({ error: insertErr.message }, { status: 400 });
  }

  return NextResponse.json({ challenge });
}
