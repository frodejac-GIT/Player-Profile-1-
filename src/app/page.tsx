import Link from "next/link";
import { currentPlayerId } from "@/lib/auth";
import { getPlayer } from "@/server/players";
import { features } from "@/lib/features";

export const dynamic = "force-dynamic";

export default async function Home() {
  const id = await currentPlayerId().catch(() => null);
  const me = id ? await getPlayer(id).catch(() => null) : null;
  return (
    <main>
      {me ? (
        <>
          <p className="mut sm">Welcome back</p>
          <h1>{me.displayName}</h1>
          <div className="card">
            {features.accounts ? <>
              <span className="mut sm">Global Player ID</span>
              <div style={{ fontWeight: 900, fontSize: 26 }}>{me.isGuest ? "Guest – not saved yet" : me.playerCode}</div>
              <span className="mut sm">{me.points} points</span>
            </> : <>
              <div style={{ fontWeight: 900, fontSize: 30, lineHeight: 1.05 }}>{me.points}</div>
              <span className="mut sm">Points</span>
            </>}
          </div>
          <Link className="btn" href="/me">My profile</Link>
          {me.isGuest && features.accounts && <Link className="btn gh" href="/login?next=/me">Save your stats</Link>}
        </>
      ) : (
        <>
          <h1>Scan.<br />Play.<br />Show off.</h1>
          <p className="mut">Scan the QR code on any FlyBY screen to join a game. No app download needed.</p>
          {features.accounts && <Link className="btn gh" href="/login">Already have a profile? Log in</Link>}
        </>
      )}
    </main>
  );
}
