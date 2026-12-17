import type { Metadata } from "next";
import Link from "next/link";
import { currentPlayerId } from "@/lib/auth";
import { env } from "@/lib/env";
import { avg, firstName, ordinal } from "@/lib/format";
import { track } from "@/server/analytics";
import { gameResult } from "@/server/stats";
import { AutoRefresh, ShareButton } from "@/components/ui";
import { features } from "@/lib/features";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your game", robots: { index: false } };

/** The after-game screen – the hook: your result, points, share, save your stats (+ replay when enabled). */
export default async function GamePage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return <main><h1>Game not found</h1></main>;
  const me = await currentPlayerId();
  const g = await gameResult(sessionId, me);
  if (!g) return <main><h1>Game not found</h1></main>;

  if (g.status !== "finished") return (
    <main>
      <AutoRefresh seconds={6} />
      <span className="tag">Lane {g.lane} · {g.venue}</span>
      <h1>Game on! 🎯</h1>
      <p className="mut">Keep this page open – your result shows up here as soon as the game ends.</p>
    </main>
  );

  await track("result_viewed", { playerId: me, venueId: g.venueId, sessionId });
  const r = g.me;
  const shareUrl = r ? `${env().APP_URL}/r/${sessionId}/${r.code}` : `${env().APP_URL}/game/${sessionId}`;
  return (
    <main>
      <span className="tag">{g.game} · Lane {g.lane} · {g.venue}</span>
      <h1>{r ? (r.rank === 1 ? "You won! 🏆" : `You finished ${ordinal(r.rank)}`) : "Game results"}</h1>
      {r && (
        <section className="hero" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", textAlign: "center", gap: 8 }}>
          {[[avg(r.average), "Average"], [String(r.count180), "180s"], [String(r.highestCheckout || "–"), "Checkout"]].map(([v, l]) => (
            <div key={l}><div style={{ fontWeight: 900, fontSize: 34, lineHeight: 1 }}>{v}</div><span className="sm">{l}</span></div>
          ))}
        </section>
      )}
      {r && <p className="sm"><b className="acc">+{r.points} points</b> <span className="mut">added to your profile</span></p>}

      {features.replays && g.clips.map((c) => (
        <a key={c.id} className="btn gh" href={`/api/replays/${c.id}`}>▶ Watch your replay{c.highlight ? ` – ${c.highlight}` : ""}</a>
      ))}
      {r && <ShareButton url={shareUrl} title="My FlyBY result" text={`${r.rank === 1 ? "Won" : `Finished ${ordinal(r.rank)}`} at ${g.venue} with a ${avg(r.average)} average 🎯`} sessionId={sessionId} />}

      {r?.isGuest && features.accounts && (
        <Link className="card" href={`/login?next=/game/${sessionId}`} style={{ textDecoration: "none", color: "inherit", border: "1.5px solid var(--acc)" }}>
          <h2>Save your stats</h2>
          <p className="sm mut" style={{ marginTop: 4 }}>Add your {features.smsLogin ? "phone number" : "email"} and keep this game, your stats and your ranking – on any phone or computer, at every FlyBY. Takes 20 seconds.</p>
        </Link>
      )}

      <div className="card">
        <h2 style={{ marginBottom: 6 }}>Scoreboard</h2>
        {g.ranking.map((p) => (
          <div key={p.playerId} className="row" style={p.playerId === me ? { color: "var(--acc)" } : undefined}>
            <span><b style={{ display: "inline-block", width: 40 }}>{ordinal(p.rank)}</b>{p.playerId === me ? "You" : firstName(p.name)}</span>
            <b>{avg(p.average)}</b>
          </div>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <Link className="btn gh" href="/me">My profile</Link>
        <Link className="btn gh" href={`/leaderboard/${g.venueId}`}>Leaderboard</Link>
      </div>
    </main>
  );
}
