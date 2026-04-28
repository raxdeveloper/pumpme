-- pumpme.tech — Supabase schema
-- Run via: psql $SUPABASE_DB_URL < supabase/schema.sql
-- Or paste into the Supabase SQL editor.

create extension if not exists "pgcrypto";

-- ==========================================================
-- creators
-- ==========================================================
create table if not exists creators (
  id uuid primary key default gen_random_uuid(),
  wallet_pubkey text unique not null,
  handle text unique not null,
  display_name text,
  symbol text,                       -- e.g. ALICE
  category text,
  x_handle text,
  x_verified boolean default false,
  x_follower_count int default 0,
  bio text,
  avatar_url text,
  token_mint text unique,
  bonding_curve_pda text,
  badge_nft_mint text,
  badge_tier text default 'Bronze',
  badge_metadata_uri text,
  momentum_score int default 0,
  momentum_trend text default 'stable',
  momentum_reasoning text,
  last_scored_at timestamptz,
  holder_count int default 0,
  total_volume_sol numeric default 0,
  challenge_completions int default 0,
  is_graduated boolean default false,
  current_price_sol numeric default 0,
  market_cap_sol numeric default 0,
  change_24h numeric default 0,
  created_at timestamptz default now()
);

create index if not exists creators_score_idx on creators (momentum_score desc);
create index if not exists creators_mcap_idx on creators (market_cap_sol desc);

-- ==========================================================
-- price history (for charts + 24h change calc)
-- ==========================================================
create table if not exists price_history (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid references creators(id) on delete cascade,
  price_sol numeric not null,
  supply numeric not null,
  market_cap_sol numeric not null,
  volume_1h numeric default 0,
  recorded_at timestamptz default now()
);
create index if not exists price_history_idx
  on price_history (creator_id, recorded_at desc);

-- ==========================================================
-- challenges
-- ==========================================================
create table if not exists challenges (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid references creators(id) on delete cascade,
  on_chain_id bigint,
  title text not null,
  description text,
  reward_bps int not null,
  deadline timestamptz not null,
  status text default 'active',  -- active | completed | failed | disputed
  stake_yes_sol numeric default 0,
  stake_no_sol numeric default 0,
  proof_url text,
  ai_confidence int,
  ai_reasoning text,
  resolved_at timestamptz,
  created_at timestamptz default now()
);
create index if not exists challenges_creator_idx on challenges (creator_id);
create index if not exists challenges_status_idx on challenges (status);
create index if not exists challenges_deadline_idx on challenges (deadline);

-- ==========================================================
-- prediction stakes (cache on-chain state for UI)
-- ==========================================================
create table if not exists prediction_stakes (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid references challenges(id) on delete cascade,
  staker_pubkey text not null,
  side boolean not null,
  amount_sol numeric not null,
  claimed boolean default false,
  created_at timestamptz default now()
);
create index if not exists stakes_challenge_idx on prediction_stakes (challenge_id);
create index if not exists stakes_staker_idx on prediction_stakes (staker_pubkey);

-- ==========================================================
-- on-chain tx log (Helius webhook sink)
-- ==========================================================
create table if not exists txs (
  id uuid primary key default gen_random_uuid(),
  signature text unique not null,
  creator_id uuid references creators(id) on delete set null,
  kind text not null,            -- buy | sell | challenge_create | stake | resolve | momentum
  wallet_pubkey text,
  sol_amount numeric,
  token_amount numeric,
  block_time timestamptz,
  raw_event jsonb,
  created_at timestamptz default now()
);
create index if not exists txs_creator_idx on txs (creator_id, block_time desc);

-- ==========================================================
-- oracle queue (off-chain -> on-chain relay)
-- ==========================================================
create table if not exists oracle_queue (
  id uuid primary key default gen_random_uuid(),
  type text not null,            -- momentum | challenge_resolution
  creator_id uuid references creators(id) on delete cascade,
  challenge_id uuid references challenges(id) on delete cascade,
  score int,
  tier_changed boolean default false,
  completed boolean,
  confidence int,
  status text default 'pending', -- pending | sent | failed
  tx_signature text,
  attempts int default 0,
  last_error text,
  created_at timestamptz default now()
);
create index if not exists queue_status_idx on oracle_queue (status, created_at);

-- ==========================================================
-- realtime subscriptions
-- ==========================================================
alter publication supabase_realtime add table creators;
alter publication supabase_realtime add table price_history;
alter publication supabase_realtime add table challenges;
alter publication supabase_realtime add table txs;
