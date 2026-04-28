"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase, type Creator } from "@/lib/supabase";
import { TIER_COLORS, type Tier } from "@/lib/tier-colors";
import { formatSol } from "@/lib/bonding-curve";

/**
 * Marquee-style live price strip across the top of the homepage.
 * Updates via Supabase realtime so prices flow without a page refresh.
 */
export default function LiveTicker({ initial }: { initial: Creator[] }) {
  const [rows, setRows] = useState<Creator[]>(initial);

  useEffect(() => {
    const channel = supabase
      .channel("ticker")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "creators" },
        (p) => {
          const u = p.new as Creator;
          setRows((prev) => {
            const idx = prev.findIndex((r) => r.id === u.id);
            if (idx === -1) return prev;
            const next = [...prev];
            next[idx] = { ...next[idx], ...u };
            return next;
          });
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  if (!rows.length) return null;

  // Duplicate the row so the marquee has a seamless wrap.
  const items = [...rows, ...rows];

  return (
    <div className="border-b border-border1 bg-bg1/60 overflow-hidden no-scrollbar">
      <div className="flex gap-8 py-2.5 ticker-track whitespace-nowrap">
        {items.map((c, i) => {
          const tierColor = TIER_COLORS[c.badge_tier as Tier] ?? "#9945FF";
          const change = c.change_24h ?? 0;
          return (
            <Link
              key={`${c.id}-${i}`}
              href={`/${c.handle}`}
              className="flex items-center gap-2 text-xs hover:text-text1 transition-colors"
            >
              <span
                className="inline-block w-1.5 h-1.5 rounded-full"
                style={{ background: tierColor }}
              />
              <span className="font-display font-semibold text-text1">
                ${c.symbol ?? c.handle.toUpperCase()}
              </span>
              <span className="font-mono-num text-text2">
                {formatSol(c.current_price_sol)}
              </span>
              <span
                className="font-mono-num"
                style={{ color: change >= 0 ? "#14F195" : "#FF4444" }}
              >
                {change >= 0 ? "+" : ""}
                {(change * 100).toFixed(1)}%
              </span>
            </Link>
          );
        })}
      </div>
      <style jsx>{`
        .ticker-track {
          animation: ticker 40s linear infinite;
        }
        .ticker-track:hover {
          animation-play-state: paused;
        }
        @keyframes ticker {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(-50%);
          }
        }
      `}</style>
    </div>
  );
}
