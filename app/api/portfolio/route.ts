/**
 * Portfolio aggregation. In production this should join Helius's getTokenAccounts
 * with the on-chain bonding-curve state for each token. For now we read from
 * Supabase's `txs` + `prediction_stakes` tables.
 */

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

export async function GET(req: NextRequest) {
  const wallet = req.nextUrl.searchParams.get("wallet");
  if (!wallet) {
    return NextResponse.json({ error: "wallet required" }, { status: 400 });
  }
  if (!supabaseAdmin) {
    return NextResponse.json({ holdings: [], stakes: [] });
  }

  // Aggregate buys/sells per creator
  const { data: txs } = await supabaseAdmin
    .from("txs")
    .select(
      "creator_id, kind, sol_amount, token_amount, creators!inner(handle, symbol, current_price_sol)"
    )
    .eq("wallet_pubkey", wallet)
    .in("kind", ["buy", "sell"])
    .order("block_time", { ascending: true });

  type Agg = {
    handle: string;
    symbol: string;
    currentPrice: number;
    amount: number;
    cost: number;
  };
  const map = new Map<string, Agg>();
  for (const t of txs ?? []) {
    const c: any = Array.isArray((t as any).creators)
      ? (t as any).creators[0]
      : (t as any).creators;
    if (!c) continue;
    const a = map.get(t.creator_id) ?? {
      handle: c.handle,
      symbol: c.symbol ?? c.handle.toUpperCase(),
      currentPrice: c.current_price_sol ?? 0,
      amount: 0,
      cost: 0,
    };
    if (t.kind === "buy") {
      a.amount += Number(t.token_amount);
      a.cost += Number(t.sol_amount);
    } else {
      a.amount -= Number(t.token_amount);
      a.cost -= Number(t.sol_amount);
    }
    map.set(t.creator_id, a);
  }

  const holdings = Array.from(map.values())
    .filter((h) => h.amount > 0)
    .map((h) => {
      const avgBuy = h.amount > 0 ? h.cost / h.amount : 0;
      const currentValue = h.amount * h.currentPrice;
      const costBasis = h.cost;
      const pnlSol = currentValue - costBasis;
      const pnlPct = costBasis > 0 ? (pnlSol / costBasis) * 100 : 0;
      return {
        handle: h.handle,
        symbol: h.symbol,
        amount: h.amount,
        avgBuy,
        currentPrice: h.currentPrice,
        pnlSol,
        pnlPct,
      };
    });

  // Stakes
  const { data: stakeRows } = await supabaseAdmin
    .from("prediction_stakes")
    .select("side, amount_sol, claimed, challenges!inner(title, status, stake_yes_sol, stake_no_sol)")
    .eq("staker_pubkey", wallet);

  const stakes = (stakeRows ?? []).map((s: any) => {
    const ch = Array.isArray(s.challenges) ? s.challenges[0] : s.challenges;
    const total = (ch.stake_yes_sol ?? 0) + (ch.stake_no_sol ?? 0);
    const odds = total > 0
      ? (s.side ? ch.stake_yes_sol : ch.stake_no_sol) / total
      : 0.5;
    let status: "active" | "won" | "lost" = "active";
    if (ch.status === "completed") status = s.side ? "won" : "lost";
    if (ch.status === "failed") status = s.side ? "lost" : "won";
    return {
      challengeTitle: ch.title,
      side: s.side,
      stakedSol: Number(s.amount_sol),
      oddsPct: odds * 100,
      status,
    };
  });

  return NextResponse.json({ holdings, stakes });
}
