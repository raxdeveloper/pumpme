# pumpme.tech

AI-scored creator reputation tokens on Solana, with on-chain prediction markets.
Solana Frontier Hackathon 2026.

## What's in this repo

```
.
├── app/                          # Next.js 14 App Router
│   ├── page.tsx                  # Landing + leaderboard (live via Supabase realtime)
│   ├── [handle]/page.tsx         # Creator profile + trade panel
│   ├── create/page.tsx           # 4-step launch wizard
│   ├── challenges/page.tsx       # All active challenges
│   ├── portfolio/page.tsx        # Connected wallet's holdings + stakes
│   └── api/
│       ├── score-creator/        # Claude momentum oracle (cron, every 6h)
│       ├── resolve-challenge/    # Claude challenge verifier
│       ├── create-profile/       # Off-chain seed for Supabase
│       ├── portfolio/            # Aggregated holdings + stakes
│       └── badge/[handle]/dp.png # Live circular pfp PNG
├── components/                   # Navbar, Leaderboard, TradePanel, PriceChart, ...
├── lib/
│   ├── bonding-curve.ts          # Quadratic curve math (mirrors on-chain)
│   ├── bonding-curve.test.ts     # Vitest tests for the curve
│   ├── badge-generator.ts        # SVG/PNG badge + circular DP (node-canvas)
│   ├── anthropic.ts              # Claude SDK wrapper, model = claude-opus-4-7
│   ├── oracle-sign.ts            # Ed25519 signing for momentum/resolve messages
│   └── supabase.ts               # Client + admin Supabase clients + types
├── programs/pump_me/             # Anchor program
│   └── programs/pump_me/src/lib.rs
├── supabase/schema.sql           # Postgres schema (run via Supabase SQL editor)
├── vercel.json                   # 6h cron for /api/score-creator
└── .env.local.example
```

## What's working in this repo

- ✅ Next.js + Tailwind monorepo with the full design system (#0A0A0A base, Solana purple/green, Space Grotesk + Inter + JetBrains Mono)
- ✅ Anchor program: quadratic bonding curve, fee splits, prediction markets, Ed25519 oracle verification (compiles offline; deploy on your machine)
- ✅ Claude API integration — `claude-opus-4-7` with adaptive thinking + structured outputs for both the momentum oracle and the challenge verifier
- ✅ Badge generator — SVG, square PNG, circular DP (downloadable pfp)
- ✅ Supabase schema + realtime leaderboard
- ✅ Buy/sell trade panel with live curve math + slippage warnings
- ✅ Profile page with Recharts price chart, graduation progress, prediction markets
- ✅ 4-step create wizard with confetti on launch
- ✅ Portfolio aggregating holdings + stakes from on-chain tx history (cached in Supabase)

## What you need to run it

You'll need accounts/keys for:

| Service | What for | Free tier OK? |
|---|---|---|
| **Anthropic** | Claude API (oracle + verifier) | Pay-as-you-go |
| **Helius** | Solana RPC + webhooks (devnet, then mainnet) | Yes |
| **Supabase** | Postgres + realtime | Yes |
| **Vercel** | Hosting + cron for the 6h oracle run | Yes |
| **Privy** (optional) | X OAuth for verified handles | Yes |
| **Twitter v2** | Real social signals for the oracle (otherwise synthetic) | Yes |

You also need:

- **Solana CLI + Anchor 0.30.1+** for `anchor build && anchor deploy --provider.cluster devnet`
- **Node 20+** for the Next.js app
- An **Ed25519 keypair** for the oracle (a Solana keypair works — `solana-keygen new -o oracle.json`)

## Running it locally

```bash
# 1. install
npm install

# 2. supabase
psql $SUPABASE_DB_URL < supabase/schema.sql
# Or paste supabase/schema.sql into the SQL editor.

# 3. env
cp .env.local.example .env.local
# Fill in the keys.

# 4. anchor build + deploy (separate terminal; needs Rust + Anchor toolchain)
cd programs/pump_me
anchor build
anchor deploy --provider.cluster devnet
# Copy the deployed program ID into NEXT_PUBLIC_PROGRAM_ID.

# 5. dev server
npm run dev
# http://localhost:3000

# 6. tests
npm test
```

## Hardcoded design decisions

- **Quadratic bonding curve, not exponential.** `K = 1e-9`. Friend.tech's exponential curve killed it at 123 holders / $4K per key. Pump.fun's quadratic is what works.
- **Graduation at 69 SOL** market cap → migrate to Raydium (off-chain step, not in this commit).
- **Fee split**: 0.5% platform, 0.3% creator, 0.2% holders, on every buy/sell. 1% per side on prediction stakes.
- **Min stake**: 100 creator tokens to participate in their prediction markets.
- **Badge tiers** scale with momentum score: Bronze 0-30, Silver 31-60, Gold 61-80, Platinum 81-99, Graduate 100 / Raydium.
- **Oracle pattern**: Claude scores → relayer process signs with Ed25519 → on-chain program verifies via the ed25519 sig-verify program. Spec says oracle is `claude-sonnet-4-20250514` — that ID is retired. Using `claude-opus-4-7` (adaptive thinking + structured outputs) for the highest-quality scoring; switch to `claude-sonnet-4-6` in `lib/anthropic.ts` if cost is a concern.

## What's wired and what still needs your toolchain

These pieces are now in place — they just need a deployed program + real env vars:

- **Anchor client (`lib/anchor.ts`)** — PDAs, `buildBuyTx`, `buildSellTx`, `buildCreateProfileTx`. Loads the IDL from `lib/idl/pump_me.json`. Run `npm run anchor:idl-copy` after `anchor build` to refresh it.
- **TradePanel** (`components/TradePanel.tsx`) — calls `program.methods.buy/sell` via the wallet adapter. Falls back to `/api/trade-fallback` when the IDL hasn't been built yet, so demos still move prices.
- **Create wizard** (`app/create/page.tsx`) — calls `program.methods.createProfile` first, then seeds Supabase. Step 2 uses Privy X OAuth when `NEXT_PUBLIC_PRIVY_APP_ID` is set, with manual fallback otherwise.
- **Helius webhook** (`app/api/helius-webhook/route.ts`) — verifies the secret, classifies events, idempotently inserts into `txs`, and updates `creators.current_price_sol` + `price_history`.
- **Relayer worker** (`scripts/relay-momentum.ts`) — `npm run relayer`. Polls `oracle_queue`, signs with `ORACLE_PRIVATE_KEY`, submits `update_momentum` / `resolve_challenge` on-chain.
- **Privy** (`components/Providers.tsx` + `components/PrivyXLogin.tsx`) — wraps the wallet stack when `NEXT_PUBLIC_PRIVY_APP_ID` is set, no-ops otherwise.

Still external to this repo:

- `anchor build && anchor deploy --provider.cluster devnet` — needs Rust + Anchor on your machine. Then copy the program ID into `NEXT_PUBLIC_PROGRAM_ID` and copy the IDL with `npm run anchor:idl-copy`.
- **Metaplex Bubblegum cNFT minting** — call from the relayer when `tier_changed=true`. The `creators.badge_nft_mint` field is ready.
- **Helius webhook setup** — see the comment block at the top of `app/api/helius-webhook/route.ts` for the exact provisioning POST.

## Going live (one-time setup)

```bash
# 1. Anchor program
cd programs/pump_me && anchor build && anchor deploy --provider.cluster devnet
cd ../..
npm run anchor:idl-copy            # copies the IDL into lib/idl/pump_me.json

# 2. Supabase
psql $SUPABASE_DB_URL < supabase/schema.sql

# 3. Helius webhook
curl -X POST "https://api.helius.xyz/v0/webhooks?api-key=$HELIUS_API_KEY" \
  -H "content-type: application/json" \
  -d '{
    "webhookURL": "https://pumpme.tech/api/helius-webhook",
    "transactionTypes": ["ANY"],
    "accountAddresses": ["'$NEXT_PUBLIC_PROGRAM_ID'"],
    "webhookType": "enhanced",
    "authHeader": "Bearer '$HELIUS_WEBHOOK_SECRET'"
  }'

# 4. Init the on-chain config (one-time, with the deployer wallet)
# (see programs/pump_me/programs/pump_me/src/lib.rs::init_config)

# 5. Run the relayer worker (long-lived process — Fly.io / Railway / a VPS)
npm run relayer
```

## Hackathon submission timeline (15 days)

You have ~15 days to May 11. I'd compress the spec's 22-day plan to:

| Days | What |
|---|---|
| 1-3 | Provision services, deploy Anchor program to devnet, wire client-side Anchor calls in TradePanel + create wizard |
| 4-6 | Helius webhooks for tx ingestion; relayer for oracle → chain |
| 7-9 | Privy + Metaplex Bubblegum cNFT mint on tier change |
| 10-11 | Self-launch your token publicly on X; onboard 5 builders |
| 12-14 | E2E tests on devnet; demo recording |
| 15 | Submit |

Skip Arweave for v1 — store badge metadata in Supabase and link to the live `/api/badge/.../dp.png` endpoint. That endpoint is already done.

## The pitch (2 min)

> Pump.fun made $1.5B on memes. Creator.fun added fee sharing. Neither has a price that means anything. pumpme.tech is the first platform where the price is real — Claude scores creator momentum every 6 hours, and that score moves the bonding curve. Holders bet on whether creators ship what they said they would, and prediction markets pay out from a real on-chain pool. 60× more Solana txs per creator than pump.fun generates per meme. 1% on every trade and every stake. The only place where the price means something.
