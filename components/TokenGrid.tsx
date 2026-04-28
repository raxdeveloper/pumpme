"use client";

import Link from "next/link";
import { type Creator } from "@/lib/supabase";
import { TIER_COLORS, type Tier } from "@/lib/tier-colors";
import { formatSol } from "@/lib/bonding-curve";
import Sparkline from "./Sparkline";
import TierPill from "./TierPill";

/**
 * Card grid of creator tokens — used for "Trending now" and "Fresh launches"
 * strips on the landing page.
 */
export default function TokenGrid({
  creators,
  highlight = "change",
}: {
  creators: Creator[];
  highlight?: "change" | "new";
}) {
  if (!creators.length) {
    return (
      <div className="card p-8 text-center text-text2 text-sm">
        Nothing here yet.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
      {creators.map((c) => {
        const tier = (c.badge_tier ?? "Bronze") as Tier;
        const tierColor = TIER_COLORS[tier] ?? "#9945FF";
        const initials = (c.symbol ?? c.handle).slice(0, 2).toUpperCase();
        const change = c.change_24h ?? 0;
        const isFresh =
          highlight === "new" &&
          Date.now() - new Date(c.created_at).getTime() < 86_400_000 * 3;

        return (
          <Link
            key={c.id}
            href={`/${c.handle}`}
            className="card card-hover p-4 flex flex-col gap-3 relative group"
          >
            {isFresh && (
              <span className="absolute top-3 right-3 text-[10px] font-medium px-2 py-0.5 rounded-full bg-up/15 text-up">
                NEW
              </span>
            )}
            <div className="flex items-center gap-3">
              <div
                className="w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0"
                style={{
                  background: "#0A0A0A",
                  border: `1.5px solid ${tierColor}`,
                  color: tierColor,
                  fontSize: 14,
                  fontWeight: 600,
                }}
              >
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-display font-semibold truncate">
                    ${c.symbol ?? c.handle.toUpperCase()}
                  </span>
                  <TierPill tier={tier} />
                </div>
                <div className="text-xs text-text2 truncate">
                  {c.display_name ?? `@${c.handle}`}
                </div>
              </div>
            </div>

            <div className="flex items-end justify-between gap-2">
              <div>
                <div className="label">Price</div>
                <div className="font-mono-num text-sm">
                  {formatSol(c.current_price_sol)} SOL
                </div>
              </div>
              <Sparkline values={fakeSparkline(c.id)} color={tierColor} />
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-text2">
                MC {formatSol(c.market_cap_sol)} SOL
              </span>
              <span className={change >= 0 ? "pill-up" : "pill-down"}>
                {change >= 0 ? "+" : ""}
                {(change * 100).toFixed(1)}%
              </span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

function fakeSparkline(seed: string): number[] {
  const s = [...seed].reduce((a, c) => a + c.charCodeAt(0), 0);
  return Array.from({ length: 24 }, (_, i) => {
    const x = Math.sin((s + i * 97) * 0.7);
    return 50 + x * 12 + i * 0.4;
  });
}
