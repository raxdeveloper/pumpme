import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * We need supabaseAdmin to be truthy or null for the existing
 * `if (!supabaseAdmin) return ...` guard pattern. To keep that pattern
 * but avoid breaking the Next.js build when env vars aren't set, we use
 * placeholder values during build. Real requests still need real env.
 */

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co";
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const ENV_OK = !!(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

export const supabase: SupabaseClient = createClient(
  supabaseUrl,
  supabaseAnonKey,
  {
    realtime: { params: { eventsPerSecond: 10 } },
  }
);

/**
 * Server-side admin client (uses service role key — never expose to browser).
 * Use only in `app/api/**` route handlers and server components.
 *
 * Returns null when SUPABASE_SERVICE_ROLE_KEY is missing OR when Next.js
 * is collecting page data at build time without real env vars set.
 */
export const supabaseAdmin: SupabaseClient | null =
  typeof window === "undefined" && serviceKey && ENV_OK
    ? createClient(supabaseUrl, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

export interface Creator {
  id: string;
  wallet_pubkey: string;
  handle: string;
  display_name: string | null;
  symbol: string | null;
  category: string | null;
  x_handle: string | null;
  x_verified: boolean;
  x_follower_count: number;
  bio: string | null;
  avatar_url: string | null;
  token_mint: string | null;
  bonding_curve_pda: string | null;
  badge_nft_mint: string | null;
  badge_tier: string;
  badge_metadata_uri: string | null;
  momentum_score: number;
  momentum_trend: string;
  momentum_reasoning: string | null;
  last_scored_at: string | null;
  holder_count: number;
  total_volume_sol: number;
  challenge_completions: number;
  is_graduated: boolean;
  current_price_sol: number;
  market_cap_sol: number;
  change_24h: number;
  created_at: string;
}

export interface Challenge {
  id: string;
  creator_id: string;
  on_chain_id: number | null;
  title: string;
  description: string | null;
  reward_bps: number;
  deadline: string;
  status: "active" | "completed" | "failed" | "disputed";
  stake_yes_sol: number;
  stake_no_sol: number;
  proof_url: string | null;
  ai_confidence: number | null;
  ai_reasoning: string | null;
  resolved_at: string | null;
  created_at: string;
}
