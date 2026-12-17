import type { Metadata } from "next";
import Link from "next/link";
import type { Period } from "@/domain/leaderboard";
import { currentPlayerId } from "@/lib/auth";
import { avg, firstName } from "@/lib/format";
import { track } from "@/server/analytics";
import { venueLeaderboard } from "@/server/stats";
import { features } from "@/lib/features";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Leaderboard" };
const PERIODS: [Period, string][] = [["weekly", "This week"], ["monthly", "This month"], ["all-time", "All time"]];

export default async function LeaderboardPage({ params, searchParams }: { params: Promise<{ venueId: string }>; searchParams: Promise<{ period?: string }> }) {
  const { venueId } = await params;
  const wanted = (await searchParams).period;
  const period = (PERIODS.find(([p]) => p === wanted)?.[0] ?? "weekly") as Period;
  if (!/^[0-9a-f-]{36}$/i.test(venueId)) return <main><h1>Venue not found</h1></main>;
  const lb = await venueLeaderboard(venueId, period);
  if (!lb) return <main><h1>Venue not found</h1></main>;
  const me = await currentPlayerId();
  await track("leaderboard_viewed", { playerId: me, venueId, props: { period } });
  const mine = lb.entries.find((e) => e.playerId === me);

  return (
    <main>
      <p className="mut sm">{lb.venue.name} · {lb.venue.city}</p>
      <h1>Leaderboard</h1>
      <nav style={{ display: "flex", gap: 6, background: "var(--s1)", borderRadius: 999, padding: 4 }}>
        {PERIODS.map(([p, label]) => (
          <Link key={p} href={`?period=${p}`} className="sm" style={{ flex: 1, textAlign: "center", padding: "10px 0", borderRadius: 999, fontWeight: 700, textDecoration: "none", color: p === period ? "var(--bg)" : "var(--mut)", background: p === period ? "var(--ink)" : "transparent" }}>{label}</Link>
        ))}
      </nav>
      {mine && <div className="card" style={{ border: "1.5px solid var(--acc)" }}><b>You’re #{mine.rank}</b> <span className="mut sm">· {mine.score} points</span></div>}
      <div className="card">
        {lb.entries.length ? lb.entries.map((e) => (
          <div key={e.playerId} className="row" style={e.playerId === me ? { color: "var(--acc)" } : undefined}>
            <span><b style={{ display: "inline-block", width: 32 }}>{e.rank}</b>{e.playerId === me ? "You" : firstName(e.name)}{e.isGuest && features.accounts ? <span className="sm mut"> · guest</span> : null}</span>
            <span><b>{e.score}</b> <span className="sm mut">pts · best {avg(e.bestAvg)}</span></span>
          </div>
        )) : <p className="mut sm">No games yet this period – be the first on the board!</p>}
      </div>
      <p className="sm mut">Points: 50 per game, +50 for a win, +20 per 180. {period === "weekly" ? "Resets every Monday." : period === "monthly" ? "Resets on the 1st." : ""}</p>
      {me && <Link className="btn gh" href="/me">My profile</Link>}
    </main>
  );
}
