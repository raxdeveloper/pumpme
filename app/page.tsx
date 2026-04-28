import Link from "next/link";
import Navbar from "@/components/Navbar";
import Leaderboard from "@/components/Leaderboard";
import LiveTicker from "@/components/LiveTicker";
import TokenGrid from "@/components/TokenGrid";
import ComparisonCards from "@/components/ComparisonCards";
import HeroShowcase from "@/components/HeroShowcase";
import { supabaseAdmin, type Creator } from "@/lib/supabase";
import { formatSol } from "@/lib/bonding-curve";

async function getInitialData(): Promise<{
  top: Creator[];
  trending: Creator[];
  fresh: Creator[];
  totals: { volume_sol: number; tokens: number; graduated: number; holders: number };
}> {
  const empty = { top: [], trending: [], fresh: [], totals: { volume_sol: 0, tokens: 0, graduated: 0, holders: 0 } };
  if (!supabaseAdmin) return empty;
  const [topRes, trendingRes, freshRes, totalTokensRes, gradRes] = await Promise.all([
    supabaseAdmin.from("creators").select("*").order("market_cap_sol", { ascending: false }).limit(12),
    supabaseAdmin.from("creators").select("*").order("change_24h", { ascending: false }).limit(8),
    supabaseAdmin.from("creators").select("*").order("created_at", { ascending: false }).limit(8),
    supabaseAdmin.from("creators").select("*", { count: "exact", head: true }),
    supabaseAdmin.from("creators").select("*", { count: "exact", head: true }).eq("is_graduated", true),
  ]);
  const top: Creator[] = topRes.data ?? [];
  const totalVolume = top.reduce((s: number, c: Creator) => s + Number(c.total_volume_sol ?? 0), 0);
  const totalHolders = top.reduce((s: number, c: Creator) => s + (c.holder_count ?? 0), 0);
  return {
    top,
    trending: trendingRes.data ?? [],
    fresh: freshRes.data ?? [],
    totals: { volume_sol: totalVolume, tokens: totalTokensRes.count ?? 0, graduated: gradRes.count ?? 0, holders: totalHolders },
  };
}

// ── shared corner tick ───────────────────────────────────────────────────────
function CT({ pos, color = "#47EB89" }: { pos: React.CSSProperties; color?: string }) {
  const r = "right" in pos; const b = "bottom" in pos;
  return (
    <svg aria-hidden="true" viewBox="0 0 8 8" className="pointer-events-none absolute z-20 block" width="8" height="8" fill="none" style={{ width: 8, height: 8, ...pos }}>
      <line x1="-8" y1={b ? "7.5" : "0.5"} x2="16" y2={b ? "7.5" : "0.5"} stroke={color} strokeWidth="1" shapeRendering="crispEdges" />
      <line x1={r ? "7.5" : "0.5"} y1="-8" x2={r ? "7.5" : "0.5"} y2="16" stroke={color} strokeWidth="1" shapeRendering="crispEdges" />
    </svg>
  );
}

// ── section badge ────────────────────────────────────────────────────────────
function SectionBadge({ label }: { label: string }) {
  return (
    <div className="inline-flex items-center gap-2 overflow-hidden rounded-full border border-[rgba(228,255,236,0.26)] bg-black px-4 py-2 shadow-[0_0_14px_rgba(71,235,137,0.06)]">
      <span className="whitespace-nowrap bg-[linear-gradient(180deg,#F7FFFA_0%,#4DFF95_100%)] bg-clip-text text-[14px] font-normal leading-5 tracking-[-0.24px] text-transparent">
        {label}
      </span>
    </div>
  );
}

// ── section heading ──────────────────────────────────────────────────────────
function SH({ title, sub, badge }: { title: string; sub?: string; badge?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 text-center mb-10">
      {badge && <SectionBadge label={badge} />}
      <h2 className="w-full bg-[linear-gradient(180deg,rgba(255,255,255,0.9)_0%,rgba(255,255,255,0.72)_100%)] bg-clip-text font-display text-[32px] font-normal leading-10 text-transparent sm:text-[44px] sm:leading-[52px] md:text-[56px] md:leading-[64px] md:tracking-[-0.56px]">
        {title}
      </h2>
      {sub && <p className="max-w-[600px] font-inter text-[15px] font-normal leading-6 text-white/60 md:text-[18px] md:leading-7">{sub}</p>}
    </div>
  );
}

// ── glass card wrapper ───────────────────────────────────────────────────────
function GlassCard({ children, accent = "#47EB89", className = "" }: { children: React.ReactNode; accent?: string; className?: string }) {
  return (
    <div className={`relative overflow-hidden rounded-[2px] border backdrop-blur-[120px] transition-transform duration-300 hover:scale-[1.015] ${className}`}
      style={{ borderColor: `${accent}22`, boxShadow: `0 0 48px -8px ${accent}18, inset 0 1px 0 rgba(255,255,255,0.04)`, background: `rgba(0,0,0,0.45)` }}>
      <CT pos={{ left: -1, top: -1 }} color={accent} />
      <CT pos={{ right: -1, top: -1 }} color={accent} />
      <CT pos={{ left: -1, bottom: -1 }} color={accent} />
      <CT pos={{ right: -1, bottom: -1 }} color={accent} />
      {children}
    </div>
  );
}

// ── How it works steps with real SVG icons ───────────────────────────────────
const STEPS = [
  {
    n: "01",
    title: "Mint your token",
    body: "Connect Phantom + X. Pay 0.05 SOL. Your SPL token + bonding curve goes live instantly.",
    accent: "#47EB89",
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M10 2L10 14" stroke="#47EB89" strokeWidth="1.5" strokeLinecap="round"/>
        <path d="M6.5 5.5L10 2L13.5 5.5" stroke="#47EB89" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M4 13C4 15.2091 6.68629 17 10 17C13.3137 17 16 15.2091 16 13" stroke="#47EB89" strokeWidth="1.5" strokeLinecap="round"/>
        <ellipse cx="10" cy="13" rx="6" ry="2" stroke="#47EB89" strokeWidth="1.5"/>
      </svg>
    ),
  },
  {
    n: "02",
    title: "AI scores you",
    body: "Claude rates your social momentum every 6 hours. The score moves your bonding curve price.",
    accent: "#a855f7",
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="3" y="6" width="14" height="10" rx="2" stroke="#a855f7" strokeWidth="1.5"/>
        <path d="M7 6V5C7 3.89543 7.89543 3 9 3H11C12.1046 3 13 3.89543 13 5V6" stroke="#a855f7" strokeWidth="1.5"/>
        <circle cx="10" cy="11" r="2" stroke="#a855f7" strokeWidth="1.5"/>
        <path d="M7.5 11H5M15 11H12.5" stroke="#a855f7" strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
    ),
  },
  {
    n: "03",
    title: "Run challenges",
    body: "Post a public goal with a deadline. Holders stake YES/NO. AI verifies proof on-chain.",
    accent: "#f59e0b",
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M10 2L12.09 7.26L17.66 7.74L13.5 11.37L14.82 16.76L10 13.77L5.18 16.76L6.5 11.37L2.34 7.74L7.91 7.26L10 2Z" stroke="#f59e0b" strokeWidth="1.5" strokeLinejoin="round"/>
      </svg>
    ),
  },
  {
    n: "04",
    title: "Graduate to DEX",
    body: "At 69 SOL market cap your token migrates to Raydium. Holders win. You earn forever.",
    accent: "#3b82f6",
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M4 15L8 10L11 13L14.5 8L17 10" stroke="#3b82f6" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M3 17H17" stroke="#3b82f6" strokeWidth="1.5" strokeLinecap="round"/>
        <path d="M14.5 8H17V10.5" stroke="#3b82f6" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
  },
];

export default async function HomePage() {
  const { top, trending, fresh, totals } = await getInitialData();

  return (
    <>
      <Navbar />
      <LiveTicker initial={top} />

      <main className="w-full flex flex-col items-center">
        {/* Video background */}
        <div className="absolute -z-10 overflow-hidden pointer-events-none inset-x-0 top-0 w-full" style={{ height: "150vh" }}>
          <img alt="" aria-hidden="true" loading="lazy" className="absolute left-0 top-0 h-full w-full object-cover opacity-0" src="/assets/video_bg.jpg" />
          <video className="absolute left-0 top-0 h-full w-full object-cover opacity-30 mix-blend-screen" src="/assets/hero-bg-a6D85si9.mp4" autoPlay loop muted playsInline aria-hidden="true" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[400px] bg-gradient-to-b from-transparent to-[#0A0A0A]" />
        </div>

        {/* Hero */}
        <HeroShowcase />

        <div className="w-full max-w-[1440px] mx-auto px-6 pb-20 space-y-24 md:space-y-32">

          {/* ── LIVE STATS ── */}
          <section>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: "Total Volume", value: `${formatSol(totals.volume_sol)} SOL`, accent: "#47EB89" },
                { label: "Tokens Minted", value: String(totals.tokens), accent: "#a855f7" },
                { label: "Graduated", value: String(totals.graduated), accent: "#f59e0b" },
                { label: "Total Holders", value: String(totals.holders), accent: "#3b82f6" },
              ].map((s) => (
                <GlassCard key={s.label} accent={s.accent} className="p-6 flex flex-col gap-1">
                  <div className="font-display text-3xl font-semibold tabular-nums" style={{ color: s.accent }}>{s.value}</div>
                  <div className="text-sm text-white/50 font-inter">{s.label}</div>
                </GlassCard>
              ))}
            </div>
          </section>

          {/* ── LEADERBOARD PREVIEW IMAGE ── */}
          <section>
            <SH
              badge="Live Leaderboard"
              title="AI-Scored Creator Rankings"
              sub="Real-time reputation scores updated every 6 hours by Claude AI. Top creators earn the most — always on-chain."
            />
            <GlassCard accent="#47EB89" className="overflow-hidden">
              {/* Browser chrome bar */}
              <div className="bg-[rgba(71,235,137,0.06)] border-b border-[rgba(71,235,137,0.12)] px-5 py-3 flex items-center gap-2">
                <div className="flex gap-1.5">
                  <span className="h-3 w-3 rounded-full bg-[#FF5F57]" />
                  <span className="h-3 w-3 rounded-full bg-[#FEBC2E]" />
                  <span className="h-3 w-3 rounded-full bg-[#28C840]" />
                </div>
                <span className="flex-1 text-center text-xs text-white/40 font-mono">pumpme.tech/leaderboard</span>
                <span className="flex items-center gap-1.5 text-[10px] px-2 py-0.5 rounded bg-[rgba(71,235,137,0.15)] text-[#47EB89] border border-[rgba(71,235,137,0.3)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#47EB89] animate-pulse" />
                  Live
                </span>
              </div>
              <div className="max-h-[600px] overflow-y-auto no-scrollbar">
                <Leaderboard initial={top.slice(0, 10)} />
              </div>
            </GlassCard>
          </section>

          {/* ── PLATFORM COMPARISON IMAGES ── */}
          <section>
            <SH
              badge="See the Difference"
              title="pumpme.tech vs creator.fun"
              sub="Real AI-verified reputation vs anonymous meme launches. See what your token page looks like on both platforms."
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* pumpme.tech — leaderboard */}
              <GlassCard accent="#47EB89" className="overflow-hidden">
                <div className="bg-[rgba(71,235,137,0.08)] border-b border-[rgba(71,235,137,0.16)] px-5 py-3 flex items-center gap-2">
                  <div className="flex gap-1.5">
                    <span className="h-3 w-3 rounded-full bg-[#FF5F57]" />
                    <span className="h-3 w-3 rounded-full bg-[#FEBC2E]" />
                    <span className="h-3 w-3 rounded-full bg-[#28C840]" />
                  </div>
                  <span className="flex-1 text-center text-xs text-white/40 font-mono">pumpme.tech/leaderboard</span>
                  <span className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded bg-[rgba(71,235,137,0.15)] text-[#47EB89] border border-[rgba(71,235,137,0.3)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#47EB89] animate-pulse" />
                    AI Verified ✓
                  </span>
                </div>
                <div className="flex flex-col w-full bg-[#0A0A0A] border-b border-[rgba(71,235,137,0.12)]" style={{ aspectRatio: "16/9" }}>
                  <div className="grid grid-cols-[30px_1fr_60px_60px] px-5 py-2 text-[10px] text-white/30 border-b border-white/[0.04]">
                    <div>#</div>
                    <div>Creator</div>
                    <div className="text-right">Price</div>
                    <div className="text-right">24h</div>
                  </div>
                  {/* Row 1 */}
                  <div className="grid grid-cols-[30px_1fr_60px_60px] px-5 py-2.5 items-center border-b border-white/[0.04] bg-[rgba(71,235,137,0.06)]">
                    <div className="font-mono text-[11px] font-semibold text-[#47EB89]">1</div>
                    <div className="flex items-center gap-2">
                      <img src="/p-coin.png" className="w-5 h-5 rounded-full border border-[#47EB89]/30" alt="" />
                      <span className="font-display text-[12px] font-semibold text-white truncate">$PUMP</span>
                    </div>
                    <div className="text-right font-mono text-[11px] text-white/80">14.2 SOL</div>
                    <div className="text-right font-mono text-[11px] text-[#47EB89]">+142%</div>
                  </div>
                  {/* Row 2 */}
                  <div className="grid grid-cols-[30px_1fr_60px_60px] px-5 py-2.5 items-center border-b border-white/[0.04]">
                    <div className="font-mono text-[11px] font-semibold text-white/30">2</div>
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-full border border-[#a855f7]/30 bg-[#a855f7]/10 flex items-center justify-center text-[8px] font-bold text-[#a855f7]">OM</div>
                      <span className="font-display text-[12px] font-semibold text-white truncate">$OMNARA</span>
                    </div>
                    <div className="text-right font-mono text-[11px] text-white/80">8.5 SOL</div>
                    <div className="text-right font-mono text-[11px] text-[#47EB89]">+84%</div>
                  </div>
                  {/* Row 3 */}
                  <div className="grid grid-cols-[30px_1fr_60px_60px] px-5 py-2.5 items-center border-b border-white/[0.04]">
                    <div className="font-mono text-[11px] font-semibold text-white/30">3</div>
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-full border border-[#f59e0b]/30 bg-[#f59e0b]/10 flex items-center justify-center text-[8px] font-bold text-[#f59e0b]">AL</div>
                      <span className="font-display text-[12px] font-semibold text-white truncate">$ALICE</span>
                    </div>
                    <div className="text-right font-mono text-[11px] text-white/80">4.1 SOL</div>
                    <div className="text-right font-mono text-[11px] text-[#47EB89]">+22%</div>
                  </div>
                  <div className="flex-1 flex items-center justify-center text-[10px] text-white/20 bg-[#050505]">
                    + 142 more creators
                  </div>
                </div>
                <div className="px-5 py-4 flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[rgba(71,235,137,0.3)] bg-[rgba(71,235,137,0.12)] shadow-[0_0_16px_rgba(71,235,137,0.4)]">
                    {/* Trophy icon */}
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M15 3H5V11C5 13.761 7.239 16 10 16C12.761 16 15 13.761 15 11V3Z" stroke="#47EB89" strokeWidth="1.5" strokeLinejoin="round"/>
                      <path d="M5 5H2.5C2.5 5 2 8 5 9" stroke="#47EB89" strokeWidth="1.5" strokeLinecap="round"/>
                      <path d="M15 5H17.5C17.5 5 18 8 15 9" stroke="#47EB89" strokeWidth="1.5" strokeLinecap="round"/>
                      <path d="M10 16V18M7 18H13" stroke="#47EB89" strokeWidth="1.5" strokeLinecap="round"/>
                    </svg>
                  </div>
                  <div>
                    <div className="font-semibold text-white text-sm">pumpme.tech</div>
                    <div className="text-xs text-white/50 mt-0.5">AI-scored creator tokens · On-chain challenges · Live Leaderboard</div>
                  </div>
                </div>
              </GlassCard>

              {/* creator.fun */}
              <GlassCard accent="#ff6666" className="overflow-hidden">
                <div className="bg-[rgba(255,102,102,0.08)] border-b border-[rgba(255,102,102,0.16)] px-5 py-3 flex items-center gap-2">
                  <div className="flex gap-1.5">
                    <span className="h-3 w-3 rounded-full bg-[#FF5F57]" />
                    <span className="h-3 w-3 rounded-full bg-[#FEBC2E]" />
                    <span className="h-3 w-3 rounded-full bg-[#28C840]" />
                  </div>
                  <span className="flex-1 text-center text-xs text-white/40 font-mono">creator.fun/token</span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[rgba(255,102,102,0.12)] text-[#ff6666] border border-[rgba(255,102,102,0.3)]">No Verification ✗</span>
                </div>
                <img src="/assets/Trade-D86A9pZ9.svg" alt="creator.fun interface" className="w-full object-cover" style={{ aspectRatio: "16/9" }} />
                <div className="px-5 py-4 flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[rgba(255,102,102,0.3)] bg-[rgba(255,102,102,0.12)]">
                    {/* X / No icon */}
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <circle cx="10" cy="10" r="7.5" stroke="#ff6666" strokeWidth="1.5"/>
                      <path d="M7.5 7.5L12.5 12.5M12.5 7.5L7.5 12.5" stroke="#ff6666" strokeWidth="1.5" strokeLinecap="round"/>
                    </svg>
                  </div>
                  <div>
                    <div className="font-semibold text-white text-sm">creator.fun</div>
                    <div className="text-xs text-white/50 mt-0.5">Anonymous launches · No AI scoring · No challenge system</div>
                  </div>
                </div>
              </GlassCard>
            </div>
          </section>

          {/* ── HOW IT WORKS ── */}
          <section>
            <SH
              badge="How it works"
              title="Launch in 4 steps"
              sub="The first reputation market with a verified AI signal — live on Solana."
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {STEPS.map((s) => (
                <GlassCard key={s.n} accent={s.accent} className="p-6 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-xl"
                      style={{ background: `${s.accent}18`, border: `1px solid ${s.accent}33` }}
                    >
                      {s.icon}
                    </div>
                    <span className="font-mono text-xs font-semibold" style={{ color: s.accent }}>{s.n}</span>
                  </div>
                  <div className="font-display font-semibold text-white text-[15px]">{s.title}</div>
                  <div className="text-white/50 text-sm leading-relaxed font-inter">{s.body}</div>
                </GlassCard>
              ))}
            </div>
          </section>

          {/* ── TRENDING ── */}
          {trending.length > 0 && (
            <section>
              <SH badge="🔥 Hot right now" title="Trending Tokens" sub="Biggest 24h movers on pumpme.tech" />
              <TokenGrid creators={trending} highlight="change" />
            </section>
          )}

          {/* ── FRESH LAUNCHES ── */}
          {fresh.length > 0 && (
            <section>
              <SH badge="✨ Just launched" title="Fresh Launches" sub="Newly minted creator tokens on pumpme.tech" />
              <TokenGrid creators={fresh} highlight="new" />
            </section>
          )}



          {/* ── COMPARISON ── */}
          <ComparisonCards />

          {/* ── FINAL CTA ── */}
          <section className="text-center">
            <SH badge="Ready?" title="Price your reputation" sub="Two minutes. 0.05 SOL. Claude AI does the rest." />
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/create"
                className="relative inline-flex h-14 items-center justify-center overflow-hidden rounded-full bg-[#47EB89] px-8 text-[16px] font-medium text-black transition-all hover:scale-[1.04] hover:shadow-[0_0_32px_rgba(71,235,137,0.5)] active:scale-[0.98]"
              >
                Launch my token →
              </Link>
              <Link
                href="/challenges"
                className="relative inline-flex h-14 items-center justify-center overflow-hidden rounded-full border border-white/20 bg-white/5 px-8 text-[16px] font-medium text-white/80 backdrop-blur-md transition-all hover:border-white/40 hover:text-white"
              >
                View Challenges
              </Link>
            </div>
          </section>

        </div>
      </main>

      {/* ── FOOTER ── */}
      <footer className="relative border-t border-white/[0.06] py-12 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <img src="/p-coin.png" alt="" width={28} height={28} className="rounded-full" />
            <span className="text-white/60 text-sm font-inter">
              <span className="text-[#47EB89] font-semibold">pump</span>me.tech
              <span className="mx-2 text-white/20">·</span>
              your reputation, on-chain
            </span>
          </div>
          <div className="flex gap-6 text-sm text-white/40">
            <a href="https://x.com/pumpmetech" target="_blank" rel="noopener" className="hover:text-white transition-colors">X / Twitter</a>
            <a href="https://github.com/pumpmetech" target="_blank" rel="noopener" className="hover:text-white transition-colors">GitHub</a>
            <Link href="/challenges" className="hover:text-white transition-colors">Challenges</Link>
            <Link href="/create" className="hover:text-white transition-colors">Launch</Link>
          </div>
        </div>
      </footer>
    </>
  );
}
