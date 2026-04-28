/**
 * Tier colors — shared between client components and the server-only
 * badge-generator.  This file MUST NOT import any Node-only modules.
 */

export type Tier = "Bronze" | "Silver" | "Gold" | "Platinum" | "Graduate";

export const TIER_COLORS: Record<Tier, string> = {
  Bronze: "#CD7F32",
  Silver: "#9945FF",
  Gold: "#14F195",
  Platinum: "#00C2FF",
  Graduate: "#FFB800",
};
