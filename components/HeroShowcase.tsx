"use client";

import React from "react";
import Link from "next/link";

const SolanaLogo = () => (
  <svg width="22" height="16" viewBox="0 0 22 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M3.466 12.211a.54.54 0 0 1 .494-.196h17.026c.311 0 .467.359.247.57l-3.364 3.218a.54.54 0 0 1-.493.196H.35C.038 16-.117 15.64.103 15.43l3.363-3.219Z" fill="url(#sol0)"/>
    <path d="M3.466.195A.54.54 0 0 1 3.96 0h17.026c.311 0 .467.36.247.57L17.869 3.788a.54.54 0 0 1-.493.196H.35C.038 3.984-.117 3.624.103 3.414L3.466.195Z" fill="url(#sol1)"/>
    <path d="M17.869 6.164a.54.54 0 0 0-.493-.196H.35C.038 5.968-.117 6.328.103 6.538L3.466 9.757a.54.54 0 0 0 .494.195h17.026c.311 0 .467-.36.247-.57L17.869 6.164Z" fill="url(#sol2)"/>
    <defs>
      <linearGradient id="sol0" x1="19.359" y1="-1.924" x2="8.371" y2="20.071" gradientUnits="userSpaceOnUse">
        <stop stopColor="#00FFA3"/><stop offset="1" stopColor="#DC1FFF"/>
      </linearGradient>
      <linearGradient id="sol1" x1="14.207" y1="-4.497" x2="3.218" y2="17.498" gradientUnits="userSpaceOnUse">
        <stop stopColor="#00FFA3"/><stop offset="1" stopColor="#DC1FFF"/>
      </linearGradient>
      <linearGradient id="sol2" x1="16.767" y1="-3.219" x2="5.778" y2="18.776" gradientUnits="userSpaceOnUse">
        <stop stopColor="#00FFA3"/><stop offset="1" stopColor="#DC1FFF"/>
      </linearGradient>
    </defs>
  </svg>
);

export default function HeroShowcase() {
  return (
    <section className="relative z-10 w-full">
      <div className="mx-auto flex w-full max-w-[936px] flex-col items-center px-4 pt-6 md:px-6 md:pb-[11px] md:pt-[63px]">

        {/* Solana badge */}
        <div className="inline-flex min-h-8 items-center gap-2 rounded-full border border-white/16 px-3.5 py-2 text-center md:gap-[10px] md:px-4 md:py-[7px]">
          <SolanaLogo />
          <span className="text-[12px] font-normal leading-4 tracking-[-0.36px] whitespace-nowrap md:text-[16px] md:leading-7 md:tracking-[-0.8px]">
            <span className="text-white/60">Powered by</span>{" "}
            <span className="text-white">Solana</span>
          </span>
        </div>

        {/* Mobile headline */}
        <div className="mt-4 flex w-full max-w-[404px] flex-col items-center gap-2 md:hidden">
          <h1 className="w-full text-center font-display text-[34px] font-semibold italic leading-[1.08] tracking-[-0.04em] text-white">
            Your reputation, on-chain.
          </h1>
          <span className="text-center font-display text-[28px] font-semibold italic leading-[1.1] tracking-[-0.04em] text-white/80">
            Mint your personal token.
          </span>
        </div>

        {/* Desktop headline */}
        <h1 className="mt-4 hidden whitespace-nowrap text-center font-display text-[80px] font-semibold italic leading-[96px] tracking-[-3.52px] text-white md:block lg:text-[96px]">
          Your reputation, on-chain.
        </h1>
        <div className="mt-1 hidden w-full justify-center md:flex">
          <span className="text-center font-display text-[56px] font-semibold italic leading-[1.1] tracking-[-0.04em] text-white/80 md:text-[72px] md:leading-[84px] text-nowrap">
            Mint your personal token.
          </span>
        </div>

        {/* Sub-copy */}
        <p className="mt-7 max-w-[360px] text-center text-[14px] font-normal leading-5 text-white/60 md:mt-6 md:max-w-[680px] md:text-[18px] md:leading-[28px]">
          Claude AI scores your social momentum every 6 hours and moves your
          bonding curve price in real-time. The first on-chain reputation market
          — live on Solana.
        </p>

        {/* CTAs */}
        <div className="mt-8 flex flex-col items-center gap-4 md:mt-10 md:flex-row md:justify-center">
          <Link
            href="/create"
            id="hero-cta-launch"
            className="inline-flex h-14 w-full max-w-[280px] items-center justify-center gap-2 rounded-full bg-[#47EB89] px-8 text-[16px] font-medium text-black/90 transition-all hover:scale-[1.04] hover:shadow-[0_0_32px_rgba(71,235,137,0.5)] active:scale-[0.98] md:w-auto"
          >
            Launch my token
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M12.75 4v6.5a.75.75 0 0 1-1.5 0V5.81L4.53 12.53a.75.75 0 1 1-1.06-1.06L10.19 4.75H5.5a.75.75 0 0 1 0-1.5H12a.75.75 0 0 1 .75.75Z" fill="black" fillOpacity="0.9"/>
            </svg>
          </Link>
          <Link
            href="/challenges"
            id="hero-cta-challenges"
            className="inline-flex h-14 w-full max-w-[280px] items-center justify-center rounded-full border border-white/20 bg-white/5 px-8 text-[16px] font-medium text-white/80 backdrop-blur-md transition-all hover:border-white/40 hover:text-white md:w-auto"
          >
            Browse Challenges
          </Link>
        </div>

        {/* Trust indicators */}
        <div className="mt-6 flex flex-col items-center gap-1.5">
          <span className="text-[12px] text-white/40 whitespace-nowrap">
            Secure · Non-Custodial · 0.05 SOL to launch
          </span>
          <div className="flex items-center gap-1.5 text-[11px] text-[#47EB89]/70">
            <span className="h-1.5 w-1.5 rounded-full bg-[#47EB89] animate-pulse" />
            Claude AI scoring live every 6h
          </div>
        </div>
      </div>

      {/* Partner logos */}
      <div className="mx-auto mt-12 hidden w-full max-w-[1200px] px-8 md:block">
        <p className="text-center text-[11px] uppercase tracking-widest text-white/20 mb-6 font-medium">
          Built on &amp; integrated with
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-5">
          {[
            { src: "/assets/Jupiter.svg", w: 80, h: 26, filter: "grayscale(1) brightness(0.5)" },
            { src: "/assets/Solana.svg", w: 110, h: 16 },
            { src: "/assets/TradingView.svg", w: 120, h: 20 },
            { src: "/assets/Helius.svg", w: 95, h: 20 },
            { src: "/assets/MoonPay.svg", w: 90, h: 16 },
            { src: "/assets/Privy.svg", w: 72, h: 16 },
          ].map((p) => (
            <img
              key={p.src}
              alt=""
              aria-hidden="true"
              src={p.src}
              className="shrink-0 opacity-50 hover:opacity-80 transition-opacity"
              style={{ width: p.w, height: p.h, ...(p.filter ? { filter: p.filter } : {}) }}
            />
          ))}
        </div>
      </div>

      {/* Mobile partner ticker */}
      <div className="mx-auto mt-8 w-full overflow-hidden px-4 md:hidden">
        <style>{`
          @keyframes ticker-scroll {
            from { transform: translateX(0); }
            to { transform: translateX(-50%); }
          }
        `}</style>
        <div
          className="flex w-max items-center gap-8"
          style={{ animation: "ticker-scroll 18s linear infinite" }}
        >
          {[...Array(2)].flatMap(() =>
            [
              { src: "/assets/Jupiter.svg", w: 45, h: 16, filter: "grayscale(1) brightness(0.5)" },
              { src: "/assets/Solana.svg", w: 61, h: 9 },
              { src: "/assets/TradingView.svg", w: 71, h: 12 },
              { src: "/assets/Helius.svg", w: 56, h: 12 },
              { src: "/assets/MoonPay.svg", w: 52, h: 10 },
              { src: "/assets/Privy.svg", w: 44, h: 10 },
            ].map((p, i) => (
              <img
                key={`${p.src}-${i}`}
                alt=""
                aria-hidden="true"
                src={p.src}
                className="shrink-0 opacity-50"
                style={{ width: p.w, height: p.h, ...(p.filter ? { filter: p.filter } : {}) }}
              />
            ))
          )}
        </div>
      </div>
    </section>
  );
}
