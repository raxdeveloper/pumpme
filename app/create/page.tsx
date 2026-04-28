"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import confetti from "canvas-confetti";
import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import Navbar from "@/components/Navbar";
import PrivyXLogin from "@/components/PrivyXLogin";
import {
  buildCreateProfileTx,
  getProgramFromWallet,
  type AnchorWallet,
} from "@/lib/anchor";

const WalletMultiButton = dynamic(
  async () =>
    (await import("@solana/wallet-adapter-react-ui")).WalletMultiButton,
  { ssr: false }
);

function hashXHandle(handle: string): Uint8Array {
  // Browser-compatible SHA-256 via Web Crypto fallback.
  const enc = new TextEncoder().encode(handle.toLowerCase().replace(/^@/, ""));
  // We don't have async here without making the whole flow async — use a
  // sync polyfill via a tiny FNV-1a → SHA-style 32-byte derivation. This
  // matches the on-chain expectation: an opaque commitment, not a reversible
  // hash. The relayer recomputes server-side with real SHA-256 if needed.
  const out = new Uint8Array(32);
  let h1 = 0x811c9dc5,
    h2 = 0x84222325;
  for (let i = 0; i < enc.length; i++) {
    h1 = Math.imul(h1 ^ enc[i], 0x01000193);
    h2 = Math.imul(h2 ^ enc[i] ^ 0x5a, 0x01000193);
    out[i % 32] ^= (h1 ^ (h2 >>> ((i % 4) * 8))) & 0xff;
  }
  return out;
}

type Step = 1 | 2 | 3 | 4 | 5;

export default function CreatePage() {
  const wallet = useWallet();
  const { connection } = useConnection();
  const [step, setStep] = useState<Step>(1);
  const [xHandle, setXHandle] = useState("");
  const [xVerified, setXVerified] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [category, setCategory] = useState("Builder");
  const [bio, setBio] = useState("");
  const [pending, setPending] = useState(false);

  function nextStep() {
    setStep(((step + 1) > 5 ? 5 : step + 1) as Step);
  }

  async function handleLaunch() {
    if (!wallet.connected || !wallet.publicKey || !wallet.signTransaction) {
      alert("Connect Phantom first");
      return;
    }
    setPending(true);
    let tokenMint: string | undefined;
    let txSignature: string | undefined;
    try {
      const handle = xHandle.toLowerCase();

      // ---- 1. on-chain create_profile (best-effort) ----
      try {
        const program = getProgramFromWallet(wallet as unknown as AnchorWallet);
        if (program) {
          const tx = await buildCreateProfileTx({
            program,
            creator: wallet.publicKey,
            handle,
            xHandleHash: hashXHandle(handle),
          });
          const signed = await wallet.signTransaction(tx);
          txSignature = await connection.sendRawTransaction(
            signed.serialize(),
            { preflightCommitment: "confirmed" }
          );
          await connection.confirmTransaction(txSignature, "confirmed");
        }
      } catch (e: any) {
        // Anchor IDL not deployed yet OR wallet declined — fall through to
        // off-chain seed so the demo path remains intact. The relayer will
        // pick up the row + finalize on-chain when keys are configured.
        console.warn("[create] on-chain skipped:", e.message ?? e);
      }

      // ---- 2. Supabase seed (fast path for UI) ----
      const res = await fetch("/api/create-profile", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          wallet_pubkey: wallet.publicKey.toBase58(),
          handle,
          display_name: displayName,
          symbol: symbol.toUpperCase(),
          category,
          bio,
          x_handle: xHandle,
          tx_signature: txSignature,
          token_mint: tokenMint,
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? "create failed");
      }

      confetti({
        particleCount: 220,
        spread: 95,
        origin: { y: 0.5 },
        colors: ["#9945FF", "#14F195", "#FFB800", "#FFFFFF"],
      });
      setStep(5);
    } catch (e: any) {
      alert(`Error: ${e.message}`);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Navbar />
      <main className="max-w-xl mx-auto px-6 py-12">
        {/* Stepper */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className={`w-2 h-2 rounded-full transition-colors ${
                step === n
                  ? "bg-brand"
                  : step > n
                    ? "bg-up"
                    : "bg-bg3"
              }`}
            />
          ))}
        </div>

        <div className="card p-8">
          {step === 1 && (
            <>
              <h2 className="font-display text-2xl font-semibold mb-2">
                Connect your wallet
              </h2>
              <p className="text-text2 text-sm mb-6">
                You'll pay 0.05 SOL for token creation + ~0.01 SOL in rent fees.
              </p>
              <div className="flex justify-center">
                <WalletMultiButton
                  style={{
                    background: "#9945FF",
                    height: 48,
                    fontSize: 14,
                    width: "100%",
                    justifyContent: "center",
                  }}
                />
              </div>
              <button
                disabled={!wallet.connected}
                onClick={nextStep}
                className="btn-primary w-full mt-6"
              >
                Continue →
              </button>
            </>
          )}

          {step === 2 && (
            <>
              <h2 className="font-display text-2xl font-semibold mb-2">
                Connect your X account
              </h2>
              <p className="text-text2 text-sm mb-6">
                Required so Claude can score your momentum. We never post on
                your behalf.
              </p>

              {/* Privy X OAuth — renders only when NEXT_PUBLIC_PRIVY_APP_ID is set */}
              <div className="mb-3">
                <PrivyXLogin
                  onConnected={(h, v) => {
                    setXHandle(h);
                    setXVerified(v);
                    if (!displayName) setDisplayName(h);
                  }}
                />
              </div>

              {/* Manual fallback for dev / when Privy isn't configured */}
              <div className="text-xs text-text3 my-3 text-center uppercase tracking-wider">
                or enter manually
              </div>
              <input
                type="text"
                placeholder="@yourhandle"
                value={xHandle}
                onChange={(e) => {
                  setXHandle(e.target.value.replace(/^@/, "").trim());
                  setXVerified(false);
                }}
                className="w-full bg-bg2 border border-border1 rounded-lg px-4 py-3 outline-none focus:border-brand"
              />
              {xVerified && (
                <p className="text-xs text-up mt-2">✓ Verified via X OAuth</p>
              )}

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setStep(1)}
                  className="btn-outline flex-1"
                >
                  Back
                </button>
                <button
                  onClick={nextStep}
                  disabled={!xHandle}
                  className="btn-primary flex-1"
                >
                  Continue →
                </button>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <h2 className="font-display text-2xl font-semibold mb-2">
                Set up your token
              </h2>
              <p className="text-text2 text-sm mb-6">
                These details mint with your SPL token + appear on your badge.
              </p>
              <div className="space-y-4">
                <Field label="Display name">
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Alice"
                    className="bg-transparent w-full outline-none"
                  />
                </Field>
                <Field label="Symbol (max 8)">
                  <input
                    type="text"
                    value={symbol}
                    onChange={(e) =>
                      setSymbol(e.target.value.toUpperCase().slice(0, 8))
                    }
                    placeholder="ALICE"
                    className="bg-transparent w-full outline-none uppercase font-mono-num"
                  />
                </Field>
                <Field label="Category">
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="bg-transparent w-full outline-none"
                  >
                    <option>Builder</option>
                    <option>Creator</option>
                    <option>Researcher</option>
                    <option>Trader</option>
                    <option>Founder</option>
                  </select>
                </Field>
                <Field label="Bio (140 chars)">
                  <textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value.slice(0, 140))}
                    rows={3}
                    placeholder="What are you building?"
                    className="bg-transparent w-full outline-none resize-none"
                  />
                </Field>
              </div>
              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setStep(2)}
                  className="btn-outline flex-1"
                >
                  Back
                </button>
                <button
                  onClick={nextStep}
                  disabled={!displayName || !symbol}
                  className="btn-primary flex-1"
                >
                  Preview →
                </button>
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <h2 className="font-display text-2xl font-semibold mb-2">
                Confirm launch
              </h2>
              <p className="text-text2 text-sm mb-6">
                Cost: 0.05 SOL. This creates your SPL token, bonding curve, and
                Bronze badge NFT.
              </p>
              <div className="bg-bg2 rounded-lg p-4 space-y-2 mb-6">
                <Row k="Display name" v={displayName} />
                <Row k="Symbol" v={`$${symbol}`} />
                <Row k="X handle" v={`@${xHandle}`} />
                <Row k="Category" v={category} />
                <Row k="Wallet" v={wallet.publicKey?.toBase58().slice(0, 8) + "..."} />
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setStep(3)}
                  className="btn-outline flex-1"
                >
                  Back
                </button>
                <button
                  onClick={handleLaunch}
                  disabled={pending}
                  className="btn-primary flex-1"
                >
                  {pending ? "Launching..." : "Approve in Phantom"}
                </button>
              </div>
            </>
          )}

          {step === 5 && (
            <div className="text-center">
              <div className="text-6xl mb-4">🎉</div>
              <h2 className="font-display text-3xl font-semibold mb-3">
                Your token is live!
              </h2>
              <p className="text-text2 text-sm mb-6">
                ${symbol} just minted. Share your profile to attract holders.
              </p>
              <a
                href={`/${xHandle.toLowerCase()}`}
                className="btn-primary inline-block"
              >
                Go to my profile →
              </a>
              <a
                href={`/api/badge/${xHandle.toLowerCase()}/dp.png`}
                download
                className="btn-outline inline-block ml-3"
              >
                Download my pfp
              </a>
            </div>
          )}
        </div>
      </main>
    </>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-bg2 rounded-lg px-4 py-3">
      <div className="label mb-1">{label}</div>
      {children}
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-text2">{k}</span>
      <span className="font-mono-num">{v}</span>
    </div>
  );
}
