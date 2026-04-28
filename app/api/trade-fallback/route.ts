/**
 * Trade fallback endpoint.
 *
 * When the Anchor IDL hasn't been generated yet (e.g. fresh checkout, before
 * `anchor build`), the TradePanel can't construct a real on-chain
 * transaction. To keep demos and previews working we mirror the buy/sell
 * effect directly into Supabase — same result on-screen, no real SOL moves.
 *
 * Once the IDL is in place, the front-end falls through to the real Anchor
 * tx and this endpoint becomes dead code (safe to leave for dev).
 */

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import {
  getMarketCap,
  getPrice,
  getSupplyFromReserves,
} from "@/lib/bonding-curve";

export const runtime = "nodejs";

export async function POST(req: NextRequest): Promise<NextResponse> {
  const body = await req.json();
  const { handle, side, sol_amount, token_amount, wallet } = body as {
    handle: string;
    side: "buy" | "sell";
    sol_amount: number;
    token_amount: number;
    wallet: string;
  };

  if (!supabaseAdmin) {
    return NextResponse.json({ error: "supabase missing" }, { status: 500 });
  }
  const { data: creator, error } = await supabaseAdmin
    .from("creators")
    .select("id, market_cap_sol, current_price_sol, total_volume_sol")
    .eq("handle", handle)
    .single();
  if (error || !creator) {
    return NextResponse.json({ error: "creator not found" }, { status: 404 });
  }

  // Apply a deterministic curve update so demo prices move convincingly.
  const reservesBefore = creator.market_cap_sol;
  const reservesAfter =
    side === "buy"
      ? reservesBefore + (sol_amount || 0)
      : Math.max(0, reservesBefore - (token_amount || 0) * (creator.current_price_sol || 0));
  const supplyAfter = getSupplyFromReserves(reservesAfter);
  const priceAfter = getPrice(supplyAfter);
  const mcapAfter = getMarketCap(supplyAfter);

  await supabaseAdmin
    .from("creators")
    .update({
      market_cap_sol: mcapAfter,
      current_price_sol: priceAfter,
      total_volume_sol:
        Number(creator.total_volume_sol ?? 0) + Math.abs(sol_amount || 0),
    })
    .eq("id", creator.id);

  await supabaseAdmin.from("price_history").insert({
    creator_id: creator.id,
    price_sol: priceAfter,
    supply: supplyAfter,
    market_cap_sol: mcapAfter,
    volume_1h: sol_amount || 0,
  });

  await supabaseAdmin.from("txs").insert({
    signature: `stub-${Date.now()}-${wallet.slice(0, 8)}`,
    creator_id: creator.id,
    kind: side,
    wallet_pubkey: wallet,
    sol_amount: sol_amount ?? null,
    token_amount: token_amount ?? null,
    block_time: new Date().toISOString(),
  });

  return NextResponse.json({
    ok: true,
    price_sol: priceAfter,
    market_cap_sol: mcapAfter,
  });
}
