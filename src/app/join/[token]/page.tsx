import type { Metadata } from "next";
import { currentPlayerId } from "@/lib/auth";
import { getPlayer } from "@/server/players";
import { sessionFromToken } from "@/server/sessions";
import { features } from "@/lib/features";
import JoinForm from "./JoinForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Join the game", robots: { index: false } };

/** Opened from the QR code on the machine. Works in any phone browser, no app needed. */
export default async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const s = await sessionFromToken(token);
  if (!s) return (<main><h1>This game has ended</h1><p className="mut">Scan the QR code on the FlyBY screen again to join the next one.</p></main>);
  const id = await currentPlayerId();
  const me = id ? await getPlayer(id) : null;
  return (
    <main>
      <span className="tag">Lane {s.lane} · {s.venue}</span>
      <h1>{me ? `Welcome back, ${me.displayName.split(" ")[0]}!` : "You’re joining the game"}</h1>
      <p className="mut">{me ? "Your games and stats are saved to your profile." : features.accounts ? "Pick a name for the scoreboard. You can save your stats after the game." : "Pick a name for the scoreboard. Your stats are saved on this phone."}</p>
      <p className="sm mut">{`${s.seated.length} of ${s.session.maxPlayers} players joined`}</p>
      <JoinForm token={token} known={Boolean(me)} />
    </main>
  );
}
