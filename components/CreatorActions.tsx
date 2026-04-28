"use client";

import { useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";

interface Props {
  handle: string;
  walletPubkey: string;
}

const DEADLINE_OPTIONS = [
  { label: "24 hours", value: 24 },
  { label: "48 hours", value: 48 },
  { label: "72 hours", value: 72 },
  { label: "1 week", value: 168 },
];

export default function CreatorActions({ handle, walletPubkey }: Props) {
  const wallet = useWallet();
  const isOwner = wallet.connected && wallet.publicKey?.toBase58() === walletPubkey;

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [rewardBps, setRewardBps] = useState(200);
  const [deadlineHours, setDeadlineHours] = useState(48);
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  if (!isOwner) return null;

  async function handleCreate() {
    if (!title.trim()) return;
    setPending(true);
    setMsg(null);
    try {
      const res = await fetch("/api/create-challenge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          creatorHandle: handle,
          wallet: wallet.publicKey!.toBase58(),
          title: title.trim(),
          description: description.trim() || undefined,
          rewardBps,
          deadlineHours,
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Failed");
      setMsg({ text: "✓ Challenge created!", ok: true });
      setTitle("");
      setDescription("");
      setOpen(false);
      // Soft reload to show new challenge
      setTimeout(() => window.location.reload(), 800);
    } catch (e: any) {
      setMsg({ text: `✗ ${e.message}`, ok: false });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-display font-semibold">Creator Controls</h2>
        <span className="text-xs px-2 py-0.5 rounded-full bg-[#9945FF]/10 text-[#9945FF] border border-[#9945FF]/20">
          Owner
        </span>
      </div>

      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className="w-full py-2.5 rounded-lg border border-dashed border-white/20 text-white/50 hover:border-[#9945FF]/50 hover:text-[#9945FF] text-sm transition-all"
        >
          + Post a Challenge
        </button>
      ) : (
        <div className="space-y-3">
          <div className="bg-white/[0.03] rounded-lg px-4 py-3">
            <div className="text-xs text-white/40 uppercase tracking-wider mb-1">Challenge title *</div>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value.slice(0, 160))}
              placeholder="I will ship X by the deadline…"
              className="bg-transparent w-full outline-none text-sm"
              maxLength={160}
            />
          </div>

          <div className="bg-white/[0.03] rounded-lg px-4 py-3">
            <div className="text-xs text-white/40 uppercase tracking-wider mb-1">Description (optional)</div>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value.slice(0, 300))}
              rows={2}
              placeholder="What counts as completion?"
              className="bg-transparent w-full outline-none text-sm resize-none"
              maxLength={300}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white/[0.03] rounded-lg px-4 py-3">
              <div className="text-xs text-white/40 uppercase tracking-wider mb-1">Curve boost</div>
              <select
                value={rewardBps}
                onChange={(e) => setRewardBps(Number(e.target.value))}
                className="bg-transparent w-full outline-none text-sm"
              >
                <option value={100}>+1%</option>
                <option value={200}>+2%</option>
                <option value={500}>+5%</option>
                <option value={1000}>+10%</option>
              </select>
            </div>

            <div className="bg-white/[0.03] rounded-lg px-4 py-3">
              <div className="text-xs text-white/40 uppercase tracking-wider mb-1">Deadline</div>
              <select
                value={deadlineHours}
                onChange={(e) => setDeadlineHours(Number(e.target.value))}
                className="bg-transparent w-full outline-none text-sm"
              >
                {DEADLINE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          </div>

          {msg && (
            <p className={`text-xs ${msg.ok ? "text-green-400" : "text-red-400"}`}>{msg.text}</p>
          )}

          <div className="flex gap-2">
            <button
              onClick={() => { setOpen(false); setMsg(null); }}
              className="flex-1 py-2.5 rounded-lg border border-white/10 text-white/50 text-sm hover:bg-white/5 transition-all"
            >
              Cancel
            </button>
            <button
              onClick={handleCreate}
              disabled={pending || !title.trim()}
              className="flex-1 py-2.5 rounded-lg bg-[#9945FF] text-white text-sm font-medium disabled:opacity-40 hover:bg-[#8035E0] transition-all"
            >
              {pending ? "Creating…" : "Post Challenge"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
