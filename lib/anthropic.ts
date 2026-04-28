import Anthropic from "@anthropic-ai/sdk";

if (!process.env.ANTHROPIC_API_KEY) {
  // Don't throw at import time — let the route surface a 500 with a useful body.
  console.warn("[anthropic] ANTHROPIC_API_KEY is not set");
}

export const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

/** Latest Opus — adaptive thinking only. See shared/model-migration.md. */
export const ORACLE_MODEL = "claude-opus-4-7";

/**
 * Strip a JSON code block fence if Claude added one despite instructions.
 * Returns the inner JSON string.
 */
export function stripJsonFence(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith("```")) {
    return trimmed.replace(/^```(?:json)?\s*/i, "").replace(/```$/, "").trim();
  }
  return trimmed;
}

/**
 * Get the first text block out of a Message response. Throws if none.
 */
export function firstText(response: Anthropic.Message): string {
  for (const block of response.content) {
    if (block.type === "text") return block.text;
  }
  throw new Error("No text block in Claude response");
}
