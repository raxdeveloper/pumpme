"use client";

import Link from "next/link";
import dynamic from "next/dynamic";

// Wallet button is browser-only (uses window)
const WalletMultiButton = dynamic(
  async () =>
    (await import("@solana/wallet-adapter-react-ui")).WalletMultiButton,
  { ssr: false }
);

export default function Navbar() {
  return (
    <nav className="sticky top-0 z-40 bg-bg0/85 backdrop-blur-md border-b border-border1">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 group">
          <img
            src="/p-coin.png"
            alt="pumpme.tech"
            width={28}
            height={28}
            className="transition-transform group-hover:scale-105 rounded-full"
          />
          <span className="font-display font-semibold tracking-tight text-[17px]">
            <span className="text-brand">pump</span>
            <span className="text-text1">me.tech</span>
          </span>
        </Link>
        <div className="hidden md:flex items-center gap-7 text-sm">
          <Link href="/" className="text-text2 hover:text-text1 transition-colors">
            Leaderboard
          </Link>
          <Link href="/challenges" className="text-text2 hover:text-text1 transition-colors">
            Challenges
          </Link>
          <Link href="/portfolio" className="text-text2 hover:text-text1 transition-colors">
            Portfolio
          </Link>
          <Link
            href="/create"
            className="text-text1 hover:text-brand transition-colors font-medium"
          >
            + Create
          </Link>
        </div>
        <div className="flex items-center gap-3">
          <WalletMultiButton
            style={{
              background: "#9945FF",
              borderRadius: 10,
              height: 38,
              fontSize: 13,
              padding: "0 16px",
              fontWeight: 500,
            }}
          />
        </div>
      </div>
    </nav>
  );
}
