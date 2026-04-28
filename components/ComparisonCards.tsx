'use client';
import React from 'react';

// ─── reusable corner tick ────────────────────────────────────────────────────
function CornerTick({ pos, color }: { pos: React.CSSProperties; color: string }) {
  const isRight = 'right' in pos;
  const isBottom = 'bottom' in pos;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 8 8"
      className="pointer-events-none absolute z-20 block overflow-hidden"
      width="8"
      height="8"
      fill="none"
      style={{ width: 8, height: 8, ...pos }}
    >
      <line
        x1={isRight ? -8 : -8} y1={isBottom ? 7.5 : 0.5}
        x2={isRight ? 16 : 16} y2={isBottom ? 7.5 : 0.5}
        stroke={color} strokeWidth="1" shapeRendering="crispEdges"
      />
      <line
        x1={isRight ? 7.5 : 0.5} y1={-8}
        x2={isRight ? 7.5 : 0.5} y2={16}
        stroke={color} strokeWidth="1" shapeRendering="crispEdges"
      />
    </svg>
  );
}

// ─── badge pill ──────────────────────────────────────────────────────────────
function BadgePill({ label }: { label: string }) {
  return (
    <div className="relative inline-flex items-center gap-2 overflow-hidden rounded-full border border-[rgba(228,255,236,0.26)] bg-black px-4 py-2 shadow-[0_0_14px_rgba(71,235,137,0.06)]">
      <span className="relative shrink-0 whitespace-nowrap bg-[linear-gradient(180deg,#F7FFFA_0%,#4DFF95_100%)] bg-clip-text text-[16px] font-normal leading-6 tracking-[-0.24px] text-transparent">
        {label}
      </span>
    </div>
  );
}

// ─── check/cross icon ────────────────────────────────────────────────────────
function CheckIcon({ color }: { color: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none" className="h-5 w-5 shrink-0" aria-hidden="true">
      <path d="M17.6453 8.03281C17.3508 7.725 17.0461 7.40781 16.9312 7.12891C16.825 6.87344 16.8187 6.45 16.8125 6.03984C16.8008 5.27734 16.7883 4.41328 16.1875 3.8125C15.5867 3.21172 14.7227 3.19922 13.9602 3.1875C13.55 3.18125 13.1266 3.175 12.8711 3.06875C12.593 2.95391 12.275 2.64922 11.9672 2.35469C11.4281 1.83672 10.8156 1.25 10 1.25C9.18437 1.25 8.57266 1.83672 8.03281 2.35469C7.725 2.64922 7.40781 2.95391 7.12891 3.06875C6.875 3.175 6.45 3.18125 6.03984 3.1875C5.27734 3.19922 4.41328 3.21172 3.8125 3.8125C3.21172 4.41328 3.20312 5.27734 3.1875 6.03984C3.18125 6.45 3.175 6.87344 3.06875 7.12891C2.95391 7.40703 2.64922 7.725 2.35469 8.03281C1.83672 8.57188 1.25 9.18437 1.25 10C1.25 10.8156 1.83672 11.4273 2.35469 11.9672C2.64922 12.275 2.95391 12.5922 3.06875 12.8711C3.175 13.1266 3.18125 13.55 3.1875 13.9602C3.19922 14.7227 3.21172 15.5867 3.8125 16.1875C4.41328 16.7883 5.27734 16.8008 6.03984 16.8125C6.45 16.8187 6.87344 16.825 7.12891 16.9312C7.40703 17.0461 7.725 17.3508 8.03281 17.6453C8.57188 18.1633 9.18437 18.75 10 18.75C10.8156 18.75 11.4273 18.1633 11.9672 17.6453C12.275 17.3508 12.5922 17.0461 12.8711 16.9312C13.1266 16.825 13.55 16.8187 13.9602 16.8125C14.7227 16.8008 15.5867 16.7883 16.1875 16.1875C16.7883 15.5867 16.8008 14.7227 16.8125 13.9602C16.8187 13.55 16.825 13.1266 16.9312 12.8711C17.0461 12.593 17.3508 12.275 17.6453 11.9672C18.1633 11.4281 18.75 10.8156 18.75 10C18.75 9.18437 18.1633 8.57266 17.6453 8.03281ZM13.5672 8.56719L9.19219 12.9422C9.13414 13.0003 9.06521 13.0464 8.98934 13.0779C8.91346 13.1093 8.83213 13.1255 8.75 13.1255C8.66787 13.1255 8.58654 13.1093 8.51066 13.0779C8.43479 13.0464 8.36586 13.0003 8.30781 12.9422L6.43281 11.0672C6.31554 10.9499 6.24965 10.7909 6.24965 10.625C6.24965 10.4591 6.31554 10.3001 6.43281 10.1828C6.55009 10.0655 6.70915 9.99965 6.875 9.99965C7.04085 9.99965 7.19991 10.0655 7.31719 10.1828L8.75 11.6164L12.6828 7.68281C12.8998 7.46573 13.25 7.46573 13.5672 7.68281C13.6253 7.74088 13.6713 7.80982 13.7027 7.88569C13.7342 7.96156 13.7503 8.04288 13.7503 8.125C13.7503 8.20712 13.7342 8.28844 13.7027 8.36431C13.6713 8.44018 13.6253 8.50912 13.5672 8.56719Z" fill={color} />
    </svg>
  );
}

function CrossIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none" className="h-5 w-5 shrink-0" aria-hidden="true">
      <path d="M10 1.875C8.39303 1.875 6.82214 2.35152 5.486 3.24431C4.14985 4.1371 3.10844 5.40605 2.49348 6.8907C1.87852 8.37535 1.71762 10.009 2.03112 11.5851C2.34463 13.1612 3.11846 14.6089 4.25476 15.7452C5.39106 16.8815 6.8388 17.6554 8.4149 17.9689C9.99099 18.2824 11.6247 18.1215 13.1093 17.5065C14.594 16.8916 15.8629 15.8502 16.7557 14.514C17.6485 13.1779 18.125 11.607 18.125 10C18.1227 7.84581 17.266 5.78051 15.7427 4.25727C14.2195 2.73403 12.1542 1.87727 10 1.875ZM12.9422 12.0578C13.0003 12.1159 13.0463 12.1848 13.0777 12.2607C13.1092 12.3366 13.1254 12.4179 13.1254 12.5C13.1254 12.5821 13.1092 12.6634 13.0777 12.7393C13.0463 12.8152 13.0003 12.8841 12.9422 12.9422C12.8841 13.0003 12.8152 13.0463 12.7393 13.0777C12.6634 13.1092 12.5821 13.1253 12.5 13.1253C12.4179 13.1253 12.3366 13.1092 12.2607 13.0777C12.1848 13.0463 12.1159 13.0003 12.0578 12.9422L10 10.8836L7.94219 12.9422C7.82491 13.0595 7.66585 13.1253 7.5 13.1253C7.33415 13.1253 7.17509 13.0595 7.05782 12.9422C6.94054 12.8249 6.87466 12.6659 6.87466 12.5C6.87466 12.3341 6.94054 12.1751 7.05782 12.0578L9.11641 10L7.05782 7.94219C6.94054 7.82491 6.87466 7.66585 6.87466 7.5C6.87466 7.33415 6.94054 7.17509 7.05782 7.05781C7.17509 6.94054 7.33415 6.87465 7.5 6.87465C7.66586 6.87465 7.82492 6.94054 7.94219 7.05781L10 9.11641L12.0578 7.05781C12.1751 6.94054 12.3341 6.87465 12.5 6.87465C12.6659 6.87465 12.8249 6.94054 12.9422 7.05781C13.0595 7.17509 13.1254 7.33415 13.1254 7.5C13.1254 7.66585 13.0595 7.82491 12.9422 7.94219L10.8836 10L12.9422 12.0578Z" fill="#FF6666" />
    </svg>
  );
}

// ─── row item ────────────────────────────────────────────────────────────────
function Row({
  icon, label, badge, accentColor,
}: { icon: React.ReactNode; label: string; badge: string; accentColor: string }) {
  return (
    <div className="flex items-center gap-3 px-5 py-3 border-b border-white/[0.06] last:border-0">
      <span style={{ color: accentColor }} className="shrink-0">{icon}</span>
      <span className="flex-1 text-[14px] leading-5 text-white/80 truncate">{label}</span>
      <div
        className="relative flex items-center justify-center rounded px-3 py-[5px] text-[13px] font-normal leading-4 shrink-0"
        style={{ background: `${accentColor}18`, color: accentColor }}
      >
        <span className="absolute left-0 top-0 h-[3px] w-[3px]" style={{ backgroundColor: accentColor }} />
        <span className="absolute right-0 top-0 h-[3px] w-[3px]" style={{ backgroundColor: accentColor }} />
        <span className="absolute left-0 bottom-0 h-[3px] w-[3px]" style={{ backgroundColor: accentColor }} />
        <span className="absolute right-0 bottom-0 h-[3px] w-[3px]" style={{ backgroundColor: accentColor }} />
        <span className="block whitespace-nowrap truncate max-w-[180px]">{badge}</span>
      </div>
    </div>
  );
}

// ─── main component ──────────────────────────────────────────────────────────
export default function ComparisonCards() {
  const badRows = [
    { label: 'No Reputation Scoring', badge: 'Anyone can rug' },
    { label: 'No AI Verification', badge: 'Unvetted creators' },
    { label: 'Dead Tokens, Dead Value', badge: 'Rugs destroy value' },
    { label: 'Isolated Token Pools', badge: 'No unified layer' },
    { label: 'Fees Extracted Forever', badge: '$1.65B+ removed' },
  ];

  const goodRows = [
    { label: 'AI Reputation Score', badge: 'Claude verifies you' },
    { label: 'On-Chain Challenges', badge: 'Bet on creators' },
    { label: 'NFT Token Launch', badge: 'Your identity = token' },
    { label: 'Volume Compounds', badge: 'Trades reward all' },
    { label: 'Winners Every Day', badge: 'Leaderboard rewards' },
  ];

  return (
    <section className="relative z-10 w-full overflow-x-hidden pt-20 md:mt-[131px] md:pt-0">
      {/* ── heading ── */}
      <div className="relative mx-auto flex w-full max-w-[1440px] flex-col items-center gap-4 px-4 text-center md:px-12 md:pb-[10px]">
        <BadgePill label="Why pumpme.tech Wins" />
        <div className="relative flex flex-col items-center gap-4">
          <h2 className="w-full bg-[linear-gradient(180deg,rgba(255,255,255,0.9)_0%,rgba(255,255,255,0.72)_100%)] bg-clip-text font-display text-[32px] font-normal leading-10 text-transparent sm:text-[44px] sm:leading-[52px] sm:tracking-[-0.44px] md:text-[64px] md:leading-[72px] md:tracking-[-0.64px]">
            The price means something
          </h2>
          <p className="w-full max-w-[357px] font-inter text-[14px] font-normal leading-[20px] tracking-[-0.084px] text-[rgba(255,255,255,0.64)] md:max-w-[708px] md:text-[18px] md:leading-7 md:tracking-[-0.198px]">
            Mint your token. Claude scores you. Holders bet on you. Everything is verified on-chain.
          </p>
        </div>
      </div>

      {/* ── cards ── */}
      <div className="mx-auto mt-8 flex w-full max-w-[1440px] flex-col items-stretch justify-center gap-6 px-4 md:mt-[46px] md:flex-row md:px-12">

        {/* ── BAD card ── */}
        <article className="group w-full md:w-[480px] transition-transform duration-300 hover:scale-[1.015]">
          <div className="flex flex-col gap-0 overflow-hidden rounded-[2px] border border-[rgba(255,102,102,0.18)] shadow-[0_0_48px_-8px_rgba(255,102,102,0.12)] backdrop-blur-[120px]">
            {/* header */}
            <div className="relative bg-[rgba(235,71,71,0.18)] px-7 py-6 flex items-start justify-between gap-4">
              <CornerTick pos={{ left: -1, top: -1 }} color="#ff6666" />
              <CornerTick pos={{ right: -1, top: -1 }} color="#ff6666" />
              <div className="flex flex-col gap-0.5">
                <h3 className="text-[20px] font-medium leading-7 text-white">Other Platforms</h3>
                <p className="text-[14px] leading-5 text-[rgba(255,183,183,0.6)]">
                  <span className="text-[#ff6666]">pump.fun</span>, bonding curves, etc.
                </p>
              </div>
              <img
                alt=""
                aria-hidden="true"
                className="h-[54px] w-[54px] shrink-0 object-contain opacity-70"
                src="/assets/old-way-capsule-BK3wcus7.png"
              />
            </div>

            {/* rows */}
            <div className="border-t border-[rgba(255,102,102,0.12)] bg-[rgba(0,0,0,0.45)]">
              {badRows.map((r) => (
                <Row key={r.label} icon={<CrossIcon />} label={r.label} badge={r.badge} accentColor="#ff6666" />
              ))}
            </div>

            {/* footer stat */}
            <div className="border-t border-[rgba(255,102,102,0.16)] bg-[rgba(235,71,71,0.14)] py-7 flex flex-col items-center gap-1">
              <CornerTick pos={{ left: -1, bottom: -1 }} color="#ff6666" />
              <CornerTick pos={{ right: -1, bottom: -1 }} color="#ff6666" />
              <div className="bg-[linear-gradient(90deg,#ff6666_0%,#ffffff_100%)] bg-clip-text text-[48px] font-normal leading-[56px] tracking-[-0.48px] text-transparent">
                -100%
              </div>
              <p className="text-[16px] leading-6 tracking-[-0.096px] text-[#ffb7b7]">Liquidity exits forever</p>
            </div>
          </div>
        </article>

        {/* ── GOOD card ── */}
        <article className="group w-full md:w-[480px] transition-transform duration-300 hover:scale-[1.015]">
          <div className="flex flex-col gap-0 overflow-hidden rounded-[2px] border border-[rgba(71,235,137,0.22)] shadow-[0_0_64px_-8px_rgba(71,235,137,0.22)] backdrop-blur-[120px]">
            {/* header */}
            <div className="relative bg-[rgba(71,235,137,0.16)] px-7 py-6 flex items-start justify-between gap-4">
              <CornerTick pos={{ left: -1, top: -1 }} color="#47eb89" />
              <CornerTick pos={{ right: -1, top: -1 }} color="#47eb89" />
              <div className="flex flex-col gap-0.5">
                <h3 className="text-[20px] font-medium leading-7 text-white">The pumpme.tech Way</h3>
                <p className="text-[14px] leading-5 text-[rgba(138,242,180,0.6)]">
                  <span className="text-[#47eb89]">AI Score</span> × NFT Tokens × Challenges
                </p>
              </div>
              {/* pumpme NFT token visual */}
              <div className="flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-full border border-[rgba(71,235,137,0.3)] bg-[rgba(71,235,137,0.12)] shadow-[0_0_24px_rgba(71,235,137,0.4)] overflow-hidden">
                <img
                  alt="pumpme token"
                  aria-hidden="true"
                  className="h-full w-full object-cover"
                  src="/p-coin.png"
                />
              </div>
            </div>

            {/* rows */}
            <div className="border-t border-[rgba(71,235,137,0.12)] bg-[rgba(0,0,0,0.45)]">
              {goodRows.map((r) => (
                <Row key={r.label} icon={<CheckIcon color="#47eb89" />} label={r.label} badge={r.badge} accentColor="#47eb89" />
              ))}
            </div>

            {/* footer stat */}
            <div className="border-t border-[rgba(71,235,137,0.16)] bg-[rgba(71,235,137,0.14)] py-7 flex flex-col items-center gap-1">
              <CornerTick pos={{ left: -1, bottom: -1 }} color="#47eb89" />
              <CornerTick pos={{ right: -1, bottom: -1 }} color="#47eb89" />
              <div className="bg-[linear-gradient(90deg,#47eb89_0%,#ffffff_100%)] bg-clip-text text-[60px] font-normal leading-[56px] tracking-[-0.6px] text-transparent">
                +∞
              </div>
              <p className="text-[16px] leading-6 tracking-[-0.096px] text-[#8af2b4]">All volume fuels $PUMP</p>
            </div>
          </div>
        </article>
      </div>

      {/* ── bottom banner ── */}
      <div className="mx-auto mt-12 w-full max-w-[1440px] px-4 md:mt-[72px] md:px-12">
        <div className="hidden w-full items-center md:flex">
          <div className="h-px flex-1 bg-white/[0.08]" />
          <span aria-hidden="true" className="mx-4 size-[4px] shrink-0 bg-white" />
          <div className="relative h-[56px] w-full max-w-[400px] bg-[linear-gradient(180deg,rgba(20,0,13,0)_0%,rgba(255,255,255,0.10)_100%)] backdrop-blur-[10px] rounded-[2px]">
            <div className="flex h-full items-center gap-3 px-4">
              {/* $PUMP logo mark */}
              <img
                src="/p-coin.png"
                alt="P Coin"
                className="relative size-8 shrink-0 rounded-full object-cover shadow-[0_0_0_0.667px_#47EB89]"
              />
              <div className="flex min-w-0 w-full items-center gap-[6px] text-center font-inter text-[16px] tracking-[-0.176px]">
                <span className="shrink-0 whitespace-nowrap font-medium leading-7 text-white">$PUMP</span>
                <span className="min-w-0 flex-1 truncate whitespace-nowrap font-normal leading-7 text-white/64">is the Official Currency of pumpme.tech</span>
              </div>
            </div>
            <span aria-hidden="true" className="pointer-events-none absolute inset-0 border border-white/16 rounded-[2px]" />
            <CornerTick pos={{ left: 0, top: 0 }} color="#FFFFFF" />
            <CornerTick pos={{ right: 0, top: 0 }} color="#FFFFFF" />
            <CornerTick pos={{ left: 0, bottom: 0 }} color="#FFFFFF" />
            <CornerTick pos={{ right: 0, bottom: 0 }} color="#FFFFFF" />
          </div>
          <span aria-hidden="true" className="mx-4 size-[4px] shrink-0 bg-white" />
          <div className="h-px flex-1 bg-white/[0.08]" />
        </div>

        {/* mobile banner */}
        <div className="relative mx-auto h-16 w-full max-w-[370px] bg-[linear-gradient(180deg,rgba(20,0,13,0)_0%,rgba(255,255,255,0.10)_100%)] backdrop-blur-[10px] md:hidden rounded-[2px]">
          <div className="flex h-full items-center gap-3 px-4">
            <img
              src="/p-coin.png"
              alt="P Coin"
              className="relative size-8 shrink-0 rounded-full object-cover"
            />
            <div className="flex min-w-0 flex-1 flex-col justify-center text-[13px] font-medium leading-5 tracking-[-0.084px] text-white/64">
              <span className="whitespace-nowrap">Powered by Solana · Built for Hackathon 2026</span>
              <span className="whitespace-nowrap"><span className="text-white">$PUMP</span> is the Official Currency of pumpme.tech</span>
            </div>
          </div>
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 border border-white/16 rounded-[2px]" />
          <CornerTick pos={{ left: 0, top: 0 }} color="#FFFFFF" />
          <CornerTick pos={{ right: 0, top: 0 }} color="#FFFFFF" />
          <CornerTick pos={{ left: 0, bottom: 0 }} color="#FFFFFF" />
          <CornerTick pos={{ right: 0, bottom: 0 }} color="#FFFFFF" />
        </div>
      </div>
    </section>
  );
}
