/**
 * Live circular pfp endpoint — generates a 400x400 PNG on demand.
 *   GET /api/badge/{handle}/dp.png
 *
 * Cached for 1h; refreshes when momentum or price changes via Supabase
 * realtime trigger (out of scope for this commit).
 */

import { NextRequest, NextResponse } from "next/server";
import { generateDPPNG, type Tier } from "@/lib/badge-generator";
import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: { handle: string } }
) {
  if (!supabaseAdmin) {
    return new NextResponse("supabase not configured", { status: 500 });
  }
  const { data: c } = await supabaseAdmin
    .from("creators")
    .select("symbol, display_name, badge_tier, momentum_score, current_price_sol, change_24h")
    .eq("handle", params.handle)
    .maybeSingle();
  if (!c) {
    return new NextResponse("not found", { status: 404 });
  }

  const png = await generateDPPNG({
    symbol: c.symbol ?? params.handle.toUpperCase(),
    displayName: c.display_name ?? params.handle,
    tier: (c.badge_tier as Tier) ?? "Bronze",
    momentumScore: c.momentum_score ?? 0,
    priceSol: c.current_price_sol ?? 0,
    change24h: c.change_24h ?? 0,
    sparkline: [], // not used in DP
  });

  return new NextResponse(png as any, {
    status: 200,
    headers: {
      "content-type": "image/png",
      "cache-control": "public, max-age=3600",
      "content-disposition": `inline; filename="${params.handle}-pfp.png"`,
    },
  });
}
