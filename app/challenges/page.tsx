import Link from "next/link";
import Navbar from "@/components/Navbar";
import { supabaseAdmin } from "@/lib/supabase";
import { TIER_COLORS, type Tier } from "@/lib/badge-generator";
import { formatSol } from "@/lib/bonding-curve";

interface ChallengeRow {
  id: string;
  title: string;
  description: string | null;
  reward_bps: number;
  deadline: string;
  status: string;
  stake_yes_sol: number;
  stake_no_sol: number;
  creator_id: string;
  creators: {
    handle: string;
    symbol: string | null;
    display_name: string | null;
    badge_tier: string;
  } | null;
}

async function getActive(): Promise<ChallengeRow[]> {
  if (!supabaseAdmin) return [];
  const { data } = await supabaseAdmin
    .from("challenges")
    .select(
      "id, title, description, reward_bps, deadline, status, stake_yes_sol, stake_no_sol, creator_id, creators!inner(handle, symbol, display_name, badge_tier)"
    )
    .eq("status", "active")
    .order("deadline", { ascending: true });
  // Supabase returns the embedded relation as an array OR object depending on FK
  // shape; normalize either way.
  return (data ?? []).map((r: any) => ({
    ...r,
    creators: Array.isArray(r.creators) ? r.creators[0] : r.creators,
  })) as ChallengeRow[];
}

export default async function ChallengesPage() {
  const challenges = await getActive();

  return (
    <>
      <Navbar />
      <main className="max-w-7xl mx-auto px-6 py-10">
        <div className="flex items-end justify-between mb-6">
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight">
              Challenges
            </h1>
            <p className="text-text2 text-sm mt-1">
              Bet on whether creators ship what they said they would.
            </p>
          </div>
          <span className="label">{challenges.length} active</span>
        </div>

        {challenges.length === 0 ? (
          <div className="card p-12 text-center text-text2">
            No active challenges. Creators can launch one from their profile.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {challenges.map((c) => (
              <ChallengeCard key={c.id} c={c} />
            ))}
          </div>
        )}
      </main>
    </>
  );
}

function ChallengeCard({ c }: { c: ChallengeRow }) {
  const creator = c.creators;
  const tierColor = TIER_COLORS[(creator?.badge_tier ?? "Bronze") as Tier];
  const initials = (creator?.symbol ?? creator?.handle ?? "??").slice(0, 2).toUpperCase();
  const total = (c.stake_yes_sol || 0) + (c.stake_no_sol || 0);
  const yesPct = total > 0 ? ((c.stake_yes_sol || 0) / total) * 100 : 50;
  const hoursLeft = Math.max(
    0,
    (new Date(c.deadline).getTime() - Date.now()) / 3_600_000
  );

  return (
    <Link
      href={`/${creator?.handle ?? ""}#trade`}
      className="card p-5 card-hover block"
    >
      <div className="flex items-center gap-3 mb-4">
        <div
          className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
          style={{
            background: "#111",
            border: `1.5px solid ${tierColor}`,
            color: tierColor,
            fontSize: 11,
            fontWeight: 600,
          }}
        >
          {initials}
        </div>
        <div className="min-w-0">
          <div className="font-display font-semibold text-sm truncate">
            ${creator?.symbol ?? creator?.handle?.toUpperCase()}
          </div>
          <div className="text-xs text-text2 truncate">
            {creator?.display_name ?? creator?.handle}
          </div>
        </div>
      </div>

      <h3 className="font-medium mb-2 line-clamp-2">{c.title}</h3>
      {c.description && (
        <p className="text-xs text-text2 line-clamp-2 mb-3">{c.description}</p>
      )}

      <div className="flex items-center justify-between text-xs mb-3">
        <span className="text-brand">
          +{(c.reward_bps / 100).toFixed(1)}% curve boost
        </span>
        <span className={hoursLeft < 6 ? "text-down" : "text-text2"}>
          {hoursLeft < 1 ? "<1h left" : `${Math.floor(hoursLeft)}h left`}
        </span>
      </div>

      <div className="flex items-center gap-2 text-xs mb-2">
        <div className="flex-1 h-1.5 bg-bg2 rounded-full overflow-hidden">
          <div className="h-full bg-up" style={{ width: `${yesPct}%` }} />
        </div>
      </div>
      <div className="flex justify-between text-xs">
        <span className="text-up">{yesPct.toFixed(0)}% YES</span>
        <span className="text-text2">{formatSol(total)} SOL staked</span>
      </div>
    </Link>
  );
}
