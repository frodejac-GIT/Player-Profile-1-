import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentPlayerId } from "@/lib/auth";
import { avg, fmtDate, ordinal } from "@/lib/format";
import { track } from "@/server/analytics";
import { getPlayer } from "@/server/players";
import { playerOverview } from "@/server/stats";
import { LogoutButton, Sparkline } from "@/components/ui";
import { features } from "@/lib/features";
import EditName from "./EditName";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My profile", robots: { index: false } };

export default async function MePage() {
  const id = await currentPlayerId();
  const me = id ? await getPlayer(id) : null;
  if (!me) redirect("/");
  const s = await playerOverview(me.id);
  await track("stats_viewed", { playerId: me.id });
  const homeVenue = s.history[0];

  return (
    <main>
      <div>
        <p className="mut sm">{!features.accounts ? "Player" : me.isGuest ? "Guest player" : me.playerCode}</p>
        <EditName name={me.displayName} />
      </div>
      {me.isGuest && features.accounts && (
        <Link className="card" href="/login?next=/me" style={{ textDecoration: "none", color: "inherit", border: "1.5px solid var(--acc)" }}>
          <h2>Save your stats</h2>
          <p className="sm mut" style={{ marginTop: 4 }}>You’re playing as a guest on this phone. Add your {features.smsLogin ? "number" : "email"} to keep everything, see your stats from any phone or computer and get your Global Player ID.</p>
        </Link>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 10 }}>
        {[[avg(s.avg), "Average"], [`${s.winRate}%`, "Win rate"], [String(s.games), "Games"], [String(s.bestCheckout || "–"), "Best checkout"], [String(s.count180), "180s"], [String(me.points), "Points"]].map(([v, l]) => (
          <div key={l} className="card" style={{ padding: 14 }}><div style={{ fontWeight: 900, fontSize: 30, lineHeight: 1.05 }}>{v}</div><span className="sm mut">{l}</span></div>
        ))}
      </div>
      <div className="card"><h2 style={{ marginBottom: 8 }}>Your average</h2><Sparkline values={s.trend} /></div>
      <div className="card">
        <h2 style={{ marginBottom: 6 }}>Game history</h2>
        {s.history.length ? s.history.map((h) => (
          <Link key={h.sessionId} href={`/game/${h.sessionId}`} className="row" style={{ color: "inherit", textDecoration: "none" }}>
            <span><b>{h.game}</b> <span className="sm mut">· {h.venue} · {fmtDate(h.endedAt)}</span></span>
            <span><b className={h.rank === 1 ? "acc" : undefined}>{ordinal(h.rank)}</b> <span className="sm mut">of {h.players} · {avg(h.average)}</span></span>
          </Link>
        )) : <p className="sm mut">No games yet. Scan the QR code on a FlyBY screen to play.</p>}
      </div>
      {homeVenue && <Link className="btn gh" href={`/leaderboard/${homeVenue.venueId}`}>Leaderboard at {homeVenue.venue}</Link>}
      {/* A guest profile lives only on this phone (cookie), so logging out would lose it for good. */}
      {!me.isGuest && <LogoutButton />}
      {me.isGuest && !features.accounts && <p className="sm mut" style={{ textAlign: "center" }}>Your profile is saved on this phone. Scan in with the same phone next time to keep adding to your stats.</p>}
    </main>
  );
}

