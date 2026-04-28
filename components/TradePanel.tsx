"use client";

import { useMemo, useState } from "react";
import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import {
  getTokensOut,
  getSolOut,
  getSlippage,
  formatSol,
} from "@/lib/bonding-curve";
import {
  buildBuyTx,
  buildSellTx,
  getProgramFromWallet,
  type AnchorWallet,
} from "@/lib/anchor";

interface Props {
  symbol: string;
  handle: string;
  priceSol: number;
  solReserves: number;
  totalSupply: number;
  /** Optional override (used in storybook/tests) */
  onTrade?: (kind: "buy" | "sell", solAmount: number, tokens: number) => Promise<void>;
}

const TOKEN_DECIMALS = 6; // matches Anchor program

export default function TradePanel({
  symbol,
  handle,
  priceSol,
  solReserves,
  totalSupply,
  onTrade,
}: Props) {
  const wallet = useWallet();
  const { connection } = useConnection();
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [solAmount, setSolAmount] = useState("0.5");
  const [tokenAmount, setTokenAmount] = useState("");
  const [pending, setPending] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const sol = parseFloat(solAmount) || 0;
  const tokens = parseFloat(tokenAmount) || 0;

  const tokensOut = useMemo(
    () => (side === "buy" ? getTokensOut(solReserves, sol) : 0),
    [side, sol, solReserves]
  );
  const solOut = useMemo(
    () => (side === "sell" ? getSolOut(totalSupply, tokens) : 0),
    [side, tokens, totalSupply]
  );
  const slippage = useMemo(
    () => (side === "buy" && sol > 0 ? getSlippage(solReserves, sol) : 0),
    [side, sol, solReserves]
  );

  async function handleTrade(): Promise<void> {
    if (!wallet.connected || !wallet.publicKey || !wallet.signTransaction) {
      alert("Connect Phantom first");
      return;
    }
    if (side === "buy" && sol <= 0) return;
    if (side === "sell" && tokens <= 0) return;

    setPending(true);
    setStatusMsg(null);

    try {
      // Storybook / unit-test injection point
      if (onTrade) {
        await onTrade(
          side,
          side === "buy" ? sol : solOut,
          side === "buy" ? tokensOut : tokens
        );
        setStatusMsg("✓ Confirmed");
        return;
      }

      // ---- on-chain trade ----
      const program = getProgramFromWallet(wallet as unknown as AnchorWallet);
      if (!program) {
        // No IDL yet — fall back to API stub so the demo still runs.
        const res = await fetch("/api/trade-fallback", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            handle,
            side,
            sol_amount: side === "buy" ? sol : 0,
            token_amount: side === "sell" ? tokens : 0,
            wallet: wallet.publicKey.toBase58(),
          }),
        });
        if (!res.ok) throw new Error((await res.text()) || "trade failed");
        setStatusMsg("✓ Recorded (devnet stub)");
        return;
      }

      const tx =
        side === "buy"
          ? await buildBuyTx({
              program,
              buyer: wallet.publicKey,
              handle,
              solAmount: sol,
              minTokensOut: Math.floor(tokensOut * 10 ** TOKEN_DECIMALS * 0.97), // 3% slippage
            })
          : await buildSellTx({
              program,
              seller: wallet.publicKey,
              handle,
              tokenAmount: Math.floor(tokens * 10 ** TOKEN_DECIMALS),
              minSolOut: solOut * 0.97,
            });

      const signed = await wallet.signTransaction(tx);
      const sig = await connection.sendRawTransaction(signed.serialize(), {
        skipPreflight: false,
        preflightCommitment: "confirmed",
      });
      await connection.confirmTransaction(sig, "confirmed");
      setStatusMsg(`✓ Confirmed · ${sig.slice(0, 16)}…`);
    } catch (e: any) {
      console.error(e);
      setStatusMsg(`✗ ${e.message ?? "Trade failed"}`);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="card p-5">
      <div className="flex items-baseline justify-between mb-4">
        <div>
          <div className="font-display font-semibold text-lg">${symbol}</div>
          <div className="font-mono-num text-text2 text-sm">
            {formatSol(priceSol)} SOL
          </div>
        </div>
      </div>

      {/* Buy/Sell toggle */}
      <div className="flex bg-bg2 rounded-lg p-1 mb-4">
        <button
          onClick={() => setSide("buy")}
          className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-colors ${
            side === "buy" ? "bg-bg3 text-text1" : "text-text2"
          }`}
        >
          Buy
        </button>
        <button
          onClick={() => setSide("sell")}
          className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-colors ${
            side === "sell" ? "bg-bg3 text-text1" : "text-text2"
          }`}
        >
          Sell
        </button>
      </div>

      {side === "buy" ? (
        <>
          <Field label="You pay" suffix="SOL">
            <input
              type="number"
              value={solAmount}
              onChange={(e) => setSolAmount(e.target.value)}
              step="0.01"
              min="0"
              className="bg-transparent w-full font-mono-num text-lg outline-none"
              placeholder="0.5"
            />
          </Field>
          {/* Quick-amount chips */}
          <div className="flex gap-2 mt-2">
            {["0.1", "0.5", "1", "2"].map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setSolAmount(amt)}
                className={`flex-1 py-1 rounded text-xs font-medium transition-colors ${
                  solAmount === amt
                    ? "bg-[#14F195]/20 text-[#14F195] border border-[#14F195]/30"
                    : "bg-bg2 text-text2 hover:bg-bg3 border border-transparent"
                }`}
              >
                {amt}
              </button>
            ))}
          </div>
          <div className="text-text2 text-xs my-2 text-center">↓</div>
          <Field label={`You receive ${symbol}`} suffix={symbol}>
            <div className="font-mono-num text-lg">{tokensOut.toFixed(2)}</div>
          </Field>
        </>
      ) : (
        <>
          <Field label="You sell" suffix={symbol}>
            <input
              type="number"
              value={tokenAmount}
              onChange={(e) => setTokenAmount(e.target.value)}
              step="1"
              min="0"
              className="bg-transparent w-full font-mono-num text-lg outline-none"
              placeholder="100"
            />
          </Field>
          <div className="text-text2 text-xs my-2 text-center">↓</div>
          <Field label="You receive SOL" suffix="SOL">
            <div className="font-mono-num text-lg">{solOut.toFixed(6)}</div>
          </Field>
        </>
      )}

      {slippage > 0.02 && side === "buy" && (
        <div className="mt-3 px-3 py-2 rounded-md bg-gold/10 border border-gold/30 text-gold text-xs">
          High price impact: {(slippage * 100).toFixed(1)}%
        </div>
      )}

      <button
        onClick={handleTrade}
        disabled={pending || !wallet.connected}
        className="w-full mt-4 py-3 rounded-lg font-medium text-sm transition-opacity disabled:opacity-40"
        style={{
          background: side === "buy" ? "#14F195" : "#FF4444",
          color: side === "buy" ? "#0A0A0A" : "#FFFFFF",
        }}
      >
        {pending
          ? "Confirming..."
          : `${side === "buy" ? "Buy" : "Sell"} $${symbol}`}
      </button>

      {statusMsg && (
        <div
          className={`text-xs mt-3 text-center font-mono-num truncate px-3 py-2 rounded-md ${
            statusMsg.startsWith("✓")
              ? "bg-green-500/10 text-green-400"
              : "bg-red-500/10 text-red-400"
          }`}
        >
          {statusMsg}
        </div>
      )}

      <div className="text-xs text-text3 mt-3 text-center">
        1% fee · 0.3% to creator · 0.2% to holders · 0.5% platform
      </div>
    </div>
  );
}

function Field({
  label,
  suffix,
  children,
}: {
  label: string;
  suffix: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-bg2 rounded-lg px-3 py-2.5">
      <div className="label mb-1">{label}</div>
      <div className="flex items-center justify-between gap-2">
        {children}
        <span className="label">{suffix}</span>
      </div>
    </div>
  );
}
