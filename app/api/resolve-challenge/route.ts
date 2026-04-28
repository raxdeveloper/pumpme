/**
 * Claude challenge verifier.
 *
 *   POST { challengeId, handle, title, description, proofType, proofUrl }
 *
 * Fetches proof content (URL preview, tweet, Github commit hash, etc.),
 * asks Claude to verify if the creator genuinely did what they said,
 * and — if confidence ≥ 70 — signs the resolution and queues the on-chain
 * `resolve_challenge` ix.
 *
 * Real SOL is at stake. Default to REJECT on ambiguity.
 */

import { NextRequest, NextResponse } from "next/server";
import { anthropic, ORACLE_MODEL, firstText, stripJsonFence } from "@/lib/anthropic";
import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const maxDuration = 60;

interface VerifyResult {
  verified: boolean;
  confidence: number; // 0-100
  reasoning: string;
  recommendation: "APPROVE" | "REJECT" | "NEEDS_MORE_INFO";
}

const SYSTEM_PROMPT = `You are a challenge verifier for pumpme.tech.

Real SOL is staked on these resolutions. Your job: verify if the creator
genuinely completed the challenge they committed to. Default to REJECT on
ambiguity. APPROVE only when the proof clearly demonstrates completion.

Be specific. If the criteria is "ship a Solana program" and the proof is a
README mentioning future plans, that's REJECT. If the proof is a deployed
program ID + commit hash + working demo, that's APPROVE.

Confidence: only ≥ 70 if you're sure either way. Below 70 means NEEDS_MORE_INFO.

RETURN ONLY VALID JSON. No markdown.
Schema: {"verified": bool, "confidence": int 0-100, "reasoning": string,
         "recommendation": "APPROVE"|"REJECT"|"NEEDS_MORE_INFO"}`;

function userPrompt(args: {
  handle: string;
  title: string;
  description: string;
  proofUrl: string;
  proofContent: string;
}): string {
  return `Verify @${args.handle}'s challenge:
Title: "${args.title}"
Criteria: "${args.description}"

Proof URL: ${args.proofUrl}
Proof content:
---
${args.proofContent.slice(0, 6000)}
---

Did the creator complete the criteria? Be strict.`;
}

async function fetchProof(url: string): Promise<string> {
  if (!url) return "(no proof URL provided)";
  try {
    const res = await fetch(url, {
      headers: { "user-agent": "pumpme-verifier/1.0" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return `HTTP ${res.status}: ${await res.text()}`;
    const text = await res.text();
    return text.slice(0, 8000);
  } catch (e: any) {
    return `Fetch error: ${e.message}`;
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { challengeId, handle, title, description, proofUrl } = body;

  if (!challengeId || !handle || !title || !description) {
    return NextResponse.json(
      { error: "challengeId, handle, title, description required" },
      { status: 400 }
    );
  }
  if (!supabaseAdmin) {
    return NextResponse.json(
      { error: "supabase not configured" },
      { status: 500 }
    );
  }

  const proofContent = await fetchProof(proofUrl ?? "");

  const response = await anthropic.messages.create({
    model: ORACLE_MODEL,
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: userPrompt({ handle, title, description, proofUrl, proofContent }),
      },
    ],
  });

  const raw = stripJsonFence(firstText(response));
  const result = JSON.parse(raw) as VerifyResult;
  result.confidence = Math.max(0, Math.min(100, Math.floor(result.confidence)));

  // Persist verifier output regardless of outcome
  await supabaseAdmin
    .from("challenges")
    .update({
      ai_confidence: result.confidence,
      ai_reasoning: result.reasoning,
      proof_url: proofUrl,
    })
    .eq("id", challengeId);

  // Auto-resolve only if confident + APPROVE/REJECT
  let queuedForChain = false;
  if (
    result.confidence >= 70 &&
    (result.recommendation === "APPROVE" || result.recommendation === "REJECT")
  ) {
    await supabaseAdmin.from("oracle_queue").insert({
      challenge_id: challengeId,
      type: "challenge_resolution",
      completed: result.verified && result.recommendation === "APPROVE",
      confidence: result.confidence,
    });
    queuedForChain = true;
  }

  return NextResponse.json({ ...result, queuedForChain });
}
