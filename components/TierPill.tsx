import { TIER_COLORS, type Tier } from "@/lib/tier-colors";

export default function TierPill({ tier }: { tier: Tier | string }) {
  const color = TIER_COLORS[tier as Tier] ?? "#9945FF";
  return (
    <span
      className="label inline-flex items-center px-2 py-0.5 rounded-full"
      style={{
        background: `${color}20`,
        color,
      }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full mr-1.5"
        style={{ background: color }}
      />
      {tier}
    </span>
  );
}
