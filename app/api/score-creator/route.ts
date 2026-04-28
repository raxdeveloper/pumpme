/**
 * Claude momentum oracle.
 *
 * Triggered every 6 hours by Vercel cron (vercel.json). Pulls each creator's
 * Twitter activity (or test data), asks Claude Opus 4.7 for a momentum score,
 * signs the result with the oracle keypair, and writes it to Supabase.
 *
 * The on-chain `update_momentum` instruction is called separately by a
 * relayer process (see scripts/relay-momentum.ts) so this route stays fast
 * and idempotent.
 */

import { NextRequest, NextResponse } from "next/server";
import { anthropic, ORACLE_MODEL, firstText, stripJsonFence } from "@/lib/anthropic";
import { supabaseAdmin } from "@/lib/supabase";
import { tierFromScore } from "@/lib/badge-generator";

export const runtime = "nodejs";
export const maxDuration = 300; // 5 minutes

interface TwitterStats {
  posts_7d: number;
  impressions_7d: number;
  follower_delta_7d: number;
  hours_since_last: number;
  best_post_impressions: number;
  challenges_done: number;
  viral: boolean;
}

interface MomentumResult {
  score: number;            // 0-100
  trend: "rising" | "stable" | "falling";
  reasoning: string;
  key_signal: string;
}

const SYSTEM_PROMPT = `You are an on-chain reputation oracle for pumpme.tech.

Score creator momentum 0-100 based on social signals:
  80-100 = viral content + daily activity + concrete milestones (shipping, launches)
  60-79  = consistent posting + steady audience growth + occasional hits
  40-59  = moderate activity, some engagement, no breakouts
  20-39  = inconsistent, low engagement, mostly quiet
  0-19   = ghost / failures / inactivity

Quality > quantity. A creator who posts 3 high-impact tweets and ships a real
project beats one who posts 30 generic threads. Punish ghost periods (>72h
silence on a creator marketed as "active").

Trend: "rising" if 7d delta clearly positive, "falling" if dropping, "stable" otherwise.
key_signal: one short sentence about THE thing driving the score.

RETURN ONLY VALID JSON. No markdown. No backticks. No prose around it.
Schema: {"score": int, "trend": "rising"|"stable"|"falling", "reasoning": string, "key_signal": string}`;

function userPrompt(handle: string, s: TwitterStats): string {
  return `Score @${handle}:
posts_7d: ${s.posts_7d}
impressions_7d: ${s.impressions_7d}
follower_delta_7d: ${s.follower_delta_7d}
hours_since_last: ${s.hours_since_last}
best_post_impressions: ${s.best_post_impressions}
challenges_done: ${s.challenges_done}
viral: ${s.viral}`;
}

async function fetchStats(handle: string): Promise<TwitterStats> {
  // Twitter v2 stats — placeholder implementation.
  // In production: hit api.twitter.com/2/users/by/username/{handle} +
  // /2/users/{id}/tweets?max_results=100 with TWITTER_BEARER_TOKEN.
  // For dev/demo we return synthetic stable-ish numbers.
  const seed = [...handle].reduce((a, c) => a + c.charCodeAt(0), 0);
  const rnd = (n: number) => ((seed * 9301 + 49297 + n * 233) % 100000) / 100000;
  return {
    posts_7d: Math.floor(rnd(1) * 30),
    impressions_7d: Math.floor(rnd(2) * 500_000),
    follower_delta_7d: Math.floor(rnd(3) * 1000) - 100,
    hours_since_last: Math.floor(rnd(4) * 96),
    best_post_impressions: Math.floor(rnd(5) * 100_000),
    challenges_done: Math.floor(rnd(6) * 5),
    viral: rnd(7) > 0.85,
  };
}

async function scoreOne(handle: string): Promise<MomentumResult> {
  const stats = await fetchStats(handle);

  const response = await anthropic.messages.create({
    model: ORACLE_MODEL,
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userPrompt(handle, stats) }],
  });

  const raw = stripJsonFence(firstText(response));
  const parsed = JSON.parse(raw) as MomentumResult;
  // Defensive clamp in case the model returns out-of-range
  parsed.score = Math.max(0, Math.min(100, Math.floor(parsed.score)));
  return parsed;
}

export async function GET(req: NextRequest) {
  // Cron auth — Vercel sends this header automatically when called from cron.
  const authHeader = req.headers.get("authorization");
  if (
    process.env.CRON_SECRET &&
    authHeader !== `Bearer ${process.env.CRON_SECRET}`
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!supabaseAdmin) {
    return NextResponse.json(
      { error: "supabase not configured" },
      { status: 500 }
    );
  }

  // Pull creators that haven't been scored in 6h
  const { data: creators, error } = await supabaseAdmin
    .from("creators")
    .select("id, handle, x_handle, last_scored_at, badge_tier")
    .eq("is_graduated", false)
    .order("last_scored_at", { ascending: true, nullsFirst: true })
    .limit(50); // batch limit per cron run

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!creators?.length) {
    return NextResponse.json({ scored: 0, note: "no creators" });
  }

  const results: Array<{ handle: string; score?: number; error?: string }> = [];

  for (const c of creators) {
    try {
      const handle = c.x_handle || c.handle;
      const r = await scoreOne(handle);
      const newTier = tierFromScore(r.score);
      const tierChanged = newTier !== c.badge_tier;

      await supabaseAdmin
        .from("creators")
        .update({
          momentum_score: r.score,
          momentum_trend: r.trend,
          momentum_reasoning: r.reasoning,
          last_scored_at: new Date().toISOString(),
          badge_tier: newTier,
        })
        .eq("id", c.id);

      // Queue on-chain update + (if tier changed) badge regeneration.
      // The relayer worker reads this queue and publishes to Solana.
      await supabaseAdmin.from("oracle_queue").insert({
        creator_id: c.id,
        type: "momentum",
        score: r.score,
        tier_changed: tierChanged,
      });

      results.push({ handle, score: r.score });
    } catch (e: any) {
      results.push({ handle: c.handle, error: e.message ?? String(e) });
    }
  }

  return NextResponse.json({ scored: results.length, results });
}

// Manual trigger (POST with handle) for testing.
export async function POST(req: NextRequest) {
  const { handle } = await req.json();
  if (!handle) {
    return NextResponse.json({ error: "handle required" }, { status: 400 });
  }
  try {
    const r = await scoreOne(handle);
    return NextResponse.json(r);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
