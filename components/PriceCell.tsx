"use client";

import { useEffect, useRef, useState } from "react";
import { formatSol } from "@/lib/bonding-curve";

/**
 * Price cell that flashes green/red for 800ms when the value changes.
 * Used in the leaderboard.
 */
export default function PriceCell({ priceSol }: { priceSol: number }) {
  const [flash, setFlash] = useState<"up" | "down" | null>(null);
  const prev = useRef<number>(priceSol);

  useEffect(() => {
    if (priceSol === prev.current) return;
    setFlash(priceSol > prev.current ? "up" : "down");
    prev.current = priceSol;
    const t = setTimeout(() => setFlash(null), 800);
    return () => clearTimeout(t);
  }, [priceSol]);

  const bg =
    flash === "up"
      ? "rgba(20,241,149,0.18)"
      : flash === "down"
        ? "rgba(255,68,68,0.18)"
        : "transparent";

  return (
    <span
      className="font-mono-num inline-block px-2 py-0.5 rounded transition-colors duration-700"
      style={{ background: bg }}
    >
      {formatSol(priceSol)} SOL
    </span>
  );
}
