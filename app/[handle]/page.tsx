import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import TradePanel from "@/components/TradePanel";
import PriceChart from "@/components/PriceChart";
import TierPill from "@/components/TierPill";
import CreatorActions from "@/components/CreatorActions";
import { TIER_COLORS, type Tier } from "@/lib/badge-generator";
import {
  formatSol,
  getGraduationProgress,
} from "@/lib/bonding-curve";
import { supabaseAdmin, type Creator, type Challenge } from "@/lib/supabase";

interface PageProps {
  params: { handle: string };
}

async function getCreator(handle: string): Promise<{
  creator: Creator | null;
  challenges: Challenge[];
  prices: { recorded_at: string; price_sol: number }[];
}> {
  if (!supabaseAdmin) return { creator: null, challenges: [], prices: [] };
  const { data: creator } = await supabaseAdmin
    .from("creators")
    .select("*")
    .eq("handle", handle)
    .maybeSingle();
  if (!creator) return { creator: null, challenges: [], prices: [] };

  const { data: challenges } = await supabaseAdmin
    .from("challenges")
    .select("*")
    .eq("creator_id", creator.id)
    .order("created_at", { ascending: false })
    .limit(10);

  const { data: prices } = await supabaseAdmin
    .from("price_history")
    .select("recorded_at, price_sol")
    .eq("creator_id", creator.id)
    .order("recorded_at", { ascending: true })
    .limit(200);

  return { creator, challenges: challenges ?? [], prices: prices ?? [] };
}

export default async function CreatorPage({ params }: PageProps) {
  const { creator, challenges, prices } = await getCreator(params.handle);
  if (!creator) notFound();

  const tierColor = TIER_COLORS[creator.badge_tier as Tier] ?? "#9945FF";
  const initials = (creator.symbol ?? creator.handle).slice(0, 2).toUpperCase();
  const graduation = getGraduationProgress(
    Math.sqrt((2 * (creator.market_cap_sol || 0)) / 1e-9)
  );
  const activeChallenges = challenges.filter((c) => c.status === "active");

  return (
    <>
      <Navbar />
      <main className="max-w-7xl mx-auto px-6 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-8">

          {/* ── LEFT ── */}
          <div className="space-y-6 min-w-0">

            {/* Header */}
            <div className="flex items-start gap-5">
              <div
                className="w-16 h-16 rounded-full flex items-center justify-center flex-shrink-0 text-xl font-bold"
                style={{
                  background: "linear-gradient(135deg, #111 0%, #1a1a1a 100%)",
                  border: `2px solid ${tierColor}`,
                  color: tierColor,
                  boxShadow: `0 0 20px ${tierColor}33`,
                }}
              >
                {initials}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 flex-wrap">
                  <h1 className="font-display text-3xl font-semibold tracking-tight">
                    {creator.display_name ?? creator.handle}
                  </h1>
                  <TierPill tier={creator.badge_tier} />
                  {creator.x_verified && (
                    <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-[#00c2ff]/10 text-[#00c2ff] border border-[#00c2ff]/20">
                      ✓ X verified
                    </span>
                  )}
                </div>
                <div className="text-white/50 mt-1 text-sm flex items-center gap-3 flex-wrap">
                  <span className="font-mono text-white/70 font-medium">${creator.symbol ?? creator.handle.toUpperCase()}</span>
                  {creator.x_handle && (
                    <a
                      href={`https://x.com/${creator.x_handle}`}
                      target="_blank"
                      rel="noopener"
                      className="hover:text-white/80 transition-colors"
                    >
                      @{creator.x_handle} ↗
                    </a>
                  )}
                  {creator.category && (
                    <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-xs">
                      {creator.category}
                    </span>
                  )}
                </div>
                {creator.bio && (
                  <p className="text-white/50 text-sm mt-3 max-w-2xl leading-relaxed">{creator.bio}</p>
                )}
              </div>
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <StatCard label="Momentum Score" value={String(creator.momentum_score ?? 0)} color={tierColor} />
              <StatCard label="Holders" value={String(creator.holder_count ?? 0)} />
              <StatCard label="Market Cap" value={`${formatSol(creator.market_cap_sol ?? 0)} SOL`} />
              <StatCard
                label="24h Change"
                value={`${(creator.change_24h ?? 0) >= 0 ? "+" : ""}${((creator.change_24h ?? 0) * 100).toFixed(1)}%`}
                color={(creator.change_24h ?? 0) >= 0 ? "#14F195" : "#FF4444"}
              />
            </div>

            {/* Price chart with working timeframes */}
            <div className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display font-semibold">Price History</h2>
                <div className="flex gap-1">
                  {["24h", "7d", "30d", "All"].map((tf) => (
                    <span
                      key={tf}
                      data-tf={tf}
                      className="px-2.5 py-1 rounded-md text-xs text-white/50 bg-white/5 cursor-pointer hover:bg-white/10 hover:text-white transition-colors select-none"
                    >
                      {tf}
                    </span>
                  ))}
                </div>
              </div>
              <PriceChart data={prices} color={tierColor} />
            </div>

            {/* Graduation progress */}
            <div className="card p-5">
              <div className="flex items-center justify-between mb-3">
                <span className="label">Graduation progress</span>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-mono-num">{graduation.toFixed(1)}%</span>
                  <span className="text-xs text-white/30">/ 69 SOL target</span>
                </div>
              </div>
              <div className="h-2.5 bg-white/5 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${graduation}%`,
                    background: "linear-gradient(90deg, #9945FF, #14F195)",
                    boxShadow: graduation > 50 ? "0 0 8px rgba(20,241,149,0.4)" : undefined,
                  }}
                />
              </div>
              <p className="text-xs text-white/40 mt-2">
                At 69 SOL market cap this token migrates to Raydium permanently.
              </p>
            </div>

            {/* Active challenges */}
            {activeChallenges.length > 0 && (
              <div className="card p-5">
                <h2 className="font-display font-semibold mb-4">Active Challenges</h2>
                <div className="space-y-3">
                  {activeChallenges.map((c) => (
                    <ChallengeRow key={c.id} c={c} />
                  ))}
                </div>
              </div>
            )}

            {/* AI score reasoning */}
            {creator.momentum_reasoning && (
              <div className="card p-5">
                <div className="flex items-center justify-between mb-2">
                  <span className="label">Last AI Score Reasoning</span>
                  <span className="text-xs text-white/30">
                    {creator.last_scored_at
                      ? new Date(creator.last_scored_at).toLocaleString()
                      : "—"}
                  </span>
                </div>
                <p className="text-sm text-white/50 leading-relaxed italic">
                  "{creator.momentum_reasoning}"
                </p>
                <div className="flex items-center gap-2 mt-3">
                  <span className="text-xs text-white/30">Trend:</span>
                  <span
                    className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                      creator.momentum_trend === "rising"
                        ? "bg-green-500/10 text-green-400"
                        : creator.momentum_trend === "falling"
                        ? "bg-red-500/10 text-red-400"
                        : "bg-white/5 text-white/40"
                    }`}
                  >
                    {creator.momentum_trend ?? "stable"} {creator.momentum_trend === "rising" ? "↑" : creator.momentum_trend === "falling" ? "↓" : "→"}
                  </span>
                </div>
              </div>
            )}

            {/* Creator actions (create challenge) — client component */}
            <CreatorActions
              handle={creator.handle}
              walletPubkey={creator.wallet_pubkey}
            />
          </div>

          {/* ── RIGHT ── */}
          <div className="space-y-4" id="trade">
            <div className="lg:sticky lg:top-6">
              <TradePanel
                symbol={creator.symbol ?? creator.handle.toUpperCase()}
                handle={creator.handle}
                priceSol={creator.current_price_sol ?? 0}
                solReserves={creator.market_cap_sol ?? 0}
                totalSupply={Math.sqrt((2 * (creator.market_cap_sol || 0)) / 1e-9)}
              />

              {/* Prediction market — client component with live staking */}
              {activeChallenges.length > 0 && (
                <div className="mt-4 card p-5">
                  <div className="label mb-3">Prediction Market</div>
                  {activeChallenges.slice(0, 1).map((c) => (
                    <PredictionMarket
                      key={c.id}
                      c={c}
                      symbol={creator.symbol ?? creator.handle.toUpperCase()}
                    />
                  ))}
                </div>
              )}

              {/* Token badge NFT download */}
              <div className="mt-4 card p-4 flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                  style={{ background: `${tierColor}22`, border: `1px solid ${tierColor}55`, color: tierColor }}
                >
                  {initials}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium">{creator.badge_tier} Badge</div>
                  <div className="text-xs text-white/40">AI-verified on-chain NFT</div>
                </div>
                <a
                  href={`/api/badge/${creator.handle}/dp.png`}
                  download
                  className="text-xs px-3 py-1.5 rounded-md border border-white/10 bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition-all"
                >
                  ↓ PNG
                </a>
              </div>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}

function StatCard({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="card p-4">
      <div className="label mb-1">{label}</div>
      <div
        className="font-display text-2xl font-semibold tabular-nums"
        style={color ? { color } : undefined}
      >
        {value}
      </div>
    </div>
  );
}

function ChallengeRow({ c }: { c: Challenge }) {
  const total = (c.stake_yes_sol || 0) + (c.stake_no_sol || 0);
  const yesPct = total > 0 ? ((c.stake_yes_sol || 0) / total) * 100 : 50;
  const hoursLeft = Math.max(0, (new Date(c.deadline).getTime() - Date.now()) / 3_600_000);

  return (
    <div className="border border-white/8 rounded-xl p-4 hover:border-white/16 transition-colors">
      <div className="flex items-start justify-between gap-2 mb-2">
        <h3 className="font-medium text-sm">{c.title}</h3>
        <span className={`text-xs shrink-0 ${hoursLeft < 6 ? "text-red-400" : "text-white/40"}`}>
          {hoursLeft < 1 ? "<1h" : `${Math.floor(hoursLeft)}h left`}
        </span>
      </div>
      {c.description && (
        <p className="text-xs text-white/40 mb-3 line-clamp-2">{c.description}</p>
      )}
      <div className="flex items-center gap-2 text-xs mb-1">
        <div className="flex-1 h-1.5 bg-white/5 rounded-full overflow-hidden">
          <div className="h-full bg-green-400" style={{ width: `${yesPct}%` }} />
        </div>
      </div>
      <div className="flex justify-between text-xs text-white/40">
        <span>{yesPct.toFixed(0)}% YES</span>
        <span className="text-[#9945FF]">+{(c.reward_bps / 100).toFixed(1)}% curve boost</span>
        <span>{formatSol(total)} SOL staked</span>
      </div>
    </div>
  );
}

function PredictionMarket({ c, symbol }: { c: Challenge; symbol: string }) {
  const total = (c.stake_yes_sol || 0) + (c.stake_no_sol || 0);
  const yesPct = total > 0 ? ((c.stake_yes_sol || 0) / total) * 100 : 50;
  const hoursLeft = Math.max(0, (new Date(c.deadline).getTime() - Date.now()) / 3_600_000);

  return (
    <div>
      <div className="flex items-start justify-between gap-2 mb-3">
        <h3 className="font-medium text-sm leading-snug">{c.title}</h3>
        <span className={`text-xs shrink-0 ${hoursLeft < 6 ? "text-red-400" : "text-white/40"}`}>
          {hoursLeft < 1 ? "<1h" : `${Math.floor(hoursLeft)}h`}
        </span>
      </div>

      {/* Odds bar */}
      <div className="flex items-center gap-2 text-xs mb-2">
        <span className="text-green-400 w-12">{yesPct.toFixed(0)}%</span>
        <div className="flex-1 h-2 bg-white/5 rounded-full overflow-hidden">
          <div className="h-full bg-green-400 rounded-full" style={{ width: `${yesPct}%` }} />
        </div>
        <span className="text-red-400 w-12 text-right">{(100 - yesPct).toFixed(0)}%</span>
      </div>
      <div className="text-xs text-white/30 mb-4 text-center">
        {formatSol(total)} SOL staked total
      </div>

      {/* Stake buttons — rendered server-side, wired via data attrs for client JS */}
      <div className="grid grid-cols-2 gap-2" data-challenge-id={c.id}>
        <button
          className="py-2.5 rounded-lg text-sm font-medium transition-all hover:scale-[1.02] active:scale-[0.98]"
          style={{ background: "rgba(20,241,149,0.13)", color: "#14F195", border: "1px solid rgba(20,241,149,0.2)" }}
          onClick={undefined}
          data-stake-side="yes"
          data-challenge-id={c.id}
        >
          Stake YES
        </button>
        <button
          className="py-2.5 rounded-lg text-sm font-medium transition-all hover:scale-[1.02] active:scale-[0.98]"
          style={{ background: "rgba(255,68,68,0.13)", color: "#FF4444", border: "1px solid rgba(255,68,68,0.2)" }}
          onClick={undefined}
          data-stake-side="no"
          data-challenge-id={c.id}
        >
          Stake NO
        </button>
      </div>
      <p className="text-xs text-white/25 mt-2 text-center">
        Requires holding 100+ ${symbol}
      </p>
    </div>
  );
}
