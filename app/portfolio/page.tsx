"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useWallet } from "@solana/wallet-adapter-react";
import Navbar from "@/components/Navbar";
import { formatSol } from "@/lib/bonding-curve";

const WalletMultiButton = dynamic(
  async () =>
    (await import("@solana/wallet-adapter-react-ui")).WalletMultiButton,
  { ssr: false }
);

interface Holding {
  symbol: string;
  handle: string;
  amount: number;
  avgBuy: number;
  currentPrice: number;
  pnlSol: number;
  pnlPct: number;
}

interface Stake {
  challengeTitle: string;
  side: boolean;
  stakedSol: number;
  oddsPct: number;
  status: "active" | "won" | "lost";
}

export default function PortfolioPage() {
  const wallet = useWallet();
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [stakes, setStakes] = useState<Stake[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!wallet.connected || !wallet.publicKey) return;
    setLoading(true);
    fetch(`/api/portfolio?wallet=${wallet.publicKey.toBase58()}`)
      .then((r) => r.json())
      .then((j) => {
        setHoldings(j.holdings ?? []);
        setStakes(j.stakes ?? []);
      })
      .finally(() => setLoading(false));
  }, [wallet.connected, wallet.publicKey]);

  if (!wallet.connected) {
    return (
      <>
        <Navbar />
        <main className="max-w-xl mx-auto px-6 py-20 text-center">
          <h1 className="font-display text-3xl font-semibold mb-3">
            Connect to view portfolio
          </h1>
          <p className="text-text2 text-sm mb-8">
            Your token holdings, prediction stakes, and tx history.
          </p>
          <div className="flex justify-center">
            <WalletMultiButton />
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <main className="max-w-7xl mx-auto px-6 py-10 space-y-8">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            Portfolio
          </h1>
          <div className="text-text2 text-sm mt-1 font-mono-num">
            {wallet.publicKey?.toBase58().slice(0, 8)}…
            {wallet.publicKey?.toBase58().slice(-4)}
          </div>
        </div>

        {/* Holdings */}
        <section>
          <h2 className="font-display font-semibold mb-4">Holdings</h2>
          {loading ? (
            <div className="card p-6 text-text2 text-sm">Loading…</div>
          ) : holdings.length === 0 ? (
            <div className="card p-6 text-text2 text-sm">No holdings yet.</div>
          ) : (
            <div className="card overflow-hidden">
              <Header
                cells={["Token", "Amount", "Avg buy", "Price", "P&L", ""]}
              />
              {holdings.map((h, i) => (
                <div
                  key={i}
                  className="grid grid-cols-[1fr_120px_120px_120px_120px_80px] px-5 py-3 items-center border-b border-border1 last:border-b-0"
                >
                  <div className="font-medium">${h.symbol}</div>
                  <div className="font-mono-num text-sm text-text2">
                    {h.amount.toFixed(2)}
                  </div>
                  <div className="font-mono-num text-sm text-text2">
                    {formatSol(h.avgBuy)}
                  </div>
                  <div className="font-mono-num text-sm">
                    {formatSol(h.currentPrice)}
                  </div>
                  <div>
                    <span
                      className={h.pnlSol >= 0 ? "pill-up" : "pill-down"}
                    >
                      {h.pnlSol >= 0 ? "+" : ""}
                      {h.pnlPct.toFixed(1)}%
                    </span>
                  </div>
                  <a
                    href={`/${h.handle}#trade`}
                    className="btn-outline text-xs px-3 py-1"
                  >
                    Trade
                  </a>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Stakes */}
        <section>
          <h2 className="font-display font-semibold mb-4">
            Prediction stakes
          </h2>
          {stakes.length === 0 ? (
            <div className="card p-6 text-text2 text-sm">No active stakes.</div>
          ) : (
            <div className="card overflow-hidden">
              <Header
                cells={["Challenge", "Side", "Staked", "Odds", "Status"]}
              />
              {stakes.map((s, i) => (
                <div
                  key={i}
                  className="grid grid-cols-[1fr_80px_120px_100px_100px] px-5 py-3 items-center border-b border-border1 last:border-b-0"
                >
                  <div className="text-sm truncate">{s.challengeTitle}</div>
                  <div>
                    <span className={s.side ? "pill-up" : "pill-down"}>
                      {s.side ? "YES" : "NO"}
                    </span>
                  </div>
                  <div className="font-mono-num text-sm">
                    {formatSol(s.stakedSol)} SOL
                  </div>
                  <div className="font-mono-num text-sm text-text2">
                    {s.oddsPct.toFixed(0)}%
                  </div>
                  <div className="text-text2 text-sm capitalize">{s.status}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </>
  );
}

function Header({ cells }: { cells: string[] }) {
  return (
    <div
      className="grid px-5 py-3 label border-b border-border1"
      style={{
        gridTemplateColumns: cells
          .map((_, i) => (i === 0 ? "1fr" : "120px"))
          .join(" "),
      }}
    >
      {cells.map((c, i) => (
        <div key={i}>{c}</div>
      ))}
    </div>
  );
}
