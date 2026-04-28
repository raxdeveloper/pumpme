"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase, type Creator } from "@/lib/supabase";
import { TIER_COLORS, type Tier } from "@/lib/tier-colors";
import { formatSol } from "@/lib/bonding-curve";
import PriceCell from "./PriceCell";
import Sparkline from "./Sparkline";
import TierPill from "./TierPill";

export default function Leaderboard({ initial }: { initial: Creator[] }) {
  const [rows, setRows] = useState<Creator[]>(initial);

  // Live updates via Supabase realtime
  useEffect(() => {
    const channel = supabase
      .channel("creators-board")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "creators" },
        (payload) => {
          const updated = payload.new as Creator;
          setRows((prev) => {
            const idx = prev.findIndex((r) => r.id === updated.id);
            if (idx === -1) return prev;
            const next = [...prev];
            next[idx] = { ...next[idx], ...updated };
            // Re-sort by mcap desc
            return next.sort((a, b) => b.market_cap_sol - a.market_cap_sol);
          });
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  if (!rows.length) {
    return (
      <div className="p-8 text-center text-white/50">
        <p className="font-display text-lg mb-2 text-white">No tokens yet — be first.</p>
        <p className="text-sm mb-4">Mint your creator token in under 2 minutes.</p>
        <Link
          href="/create"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#47EB89] text-black text-sm font-medium hover:scale-[1.03] transition-transform"
        >
          Launch my token →
        </Link>
      </div>
    );
  }

  return (
    <div className="overflow-hidden">
      <div className="grid grid-cols-[40px_1fr_120px_90px_120px_100px_80px] px-5 py-3 text-white/30 label border-b border-white/[0.06]">
        <div>#</div>
        <div>Creator</div>
        <div className="text-right">Price</div>
        <div className="text-right">24h</div>
        <div className="text-right">Mcap</div>
        <div></div>
        <div></div>
      </div>
      {rows.map((c, i) => {
        const tierColor = TIER_COLORS[c.badge_tier as Tier] ?? "#9945FF";
        const initials = (c.symbol ?? c.handle).slice(0, 2).toUpperCase();
        const change = c.change_24h ?? 0;
        const isFirst = i === 0;
        return (
          <Link
            key={c.id}
            href={`/${c.handle}`}
            className="grid grid-cols-[40px_1fr_120px_90px_120px_100px_80px] px-5 py-3.5 items-center border-b border-white/[0.06] last:border-b-0 hover:bg-white/[0.02] transition-colors"
            style={isFirst ? { background: "rgba(71,235,137,0.04)" } : undefined}
          >
            <div
              className="font-mono-num text-sm font-semibold"
              style={{ color: isFirst ? "#47EB89" : "rgba(255,255,255,0.3)" }}
            >
              {i + 1}
            </div>
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-[11px] font-bold"
                style={{
                  background: `${tierColor}18`,
                  border: `1.5px solid ${tierColor}55`,
                  color: tierColor,
                }}
              >
                {initials}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display font-semibold truncate text-sm">
                    ${c.symbol ?? c.handle.toUpperCase()}
                  </span>
                  <TierPill tier={c.badge_tier} />
                </div>
                <div className="text-xs text-white/40 truncate">
                  {c.display_name ?? c.handle}
                </div>
              </div>
            </div>
            <div className="text-right">
              <PriceCell priceSol={c.current_price_sol} />
            </div>
            <div className="text-right">
              <span className={change >= 0 ? "pill-up" : "pill-down"}>
                {change >= 0 ? "+" : ""}
                {(change * 100).toFixed(1)}%
              </span>
            </div>
            <div className="text-right font-mono-num text-sm text-white/70">
              {formatSol(c.market_cap_sol)} SOL
            </div>
            <div className="flex justify-end">
              <Sparkline values={fakeSparkline(c.id)} color={tierColor} />
            </div>
            <div>
              <Link
                href={`/${c.handle}#trade`}
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center justify-center px-3 py-1.5 rounded-md text-xs font-medium bg-[#9945FF] text-white hover:bg-[#8035E0] transition-colors"
              >
                Buy
              </Link>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

function fakeSparkline(seed: string): number[] {
  // Stable "random" sparkline per id so rows look real until price_history fills up.
  const s = [...seed].reduce((a, c) => a + c.charCodeAt(0), 0);
  return Array.from({ length: 24 }, (_, i) => {
    const x = Math.sin((s + i * 97) * 0.7);
    return 50 + x * 12 + i * 0.4;
  });
}
