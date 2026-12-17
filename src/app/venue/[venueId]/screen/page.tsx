import type { Metadata } from "next";
import { firstName } from "@/lib/format";
import { venueLeaderboard } from "@/server/stats";
import { AutoRefresh } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Venue screen", robots: { index: false } };

/** Full-screen weekly leaderboard for the TV above the bar. Open it in the TV's browser. */
export default async function VenueScreen({ params }: { params: Promise<{ venueId: string }> }) {
  const { venueId } = await params;
  const lb = /^[0-9a-f-]{36}$/i.test(venueId) ? await venueLeaderboard(venueId, "weekly", 10) : null;
  if (!lb) return <main><h1>Venue not found</h1></main>;
  return (
    <div style={{ minHeight: "100dvh", padding: "4vh 5vw", display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: "4vw", background: "radial-gradient(circle at 85% 0%, #3a1a10, #0b0a09 60%)", color: "#f3ebdd" }}>
      <AutoRefresh seconds={30} />
      <section>
        <div style={{ fontSize: "2vw", fontWeight: 800, letterSpacing: ".06em", opacity: .7 }}>{lb.venue.name.toUpperCase()} · THIS WEEK</div>
        <div style={{ display: "grid", gap: "1.2vh", marginTop: "3vh" }}>
          {lb.entries.length ? lb.entries.map((e) => (
            <div key={e.playerId} style={{ display: "flex", alignItems: "center", gap: "2vw", padding: "1.4vh 1.6vw", borderRadius: 14, fontSize: "2.4vw", fontWeight: 800, background: e.rank === 1 ? "#ff5b3a" : "rgba(255,255,255,.06)", color: e.rank === 1 ? "#140a06" : undefined }}>
              <span style={{ width: "3vw" }}>{e.rank}</span><span style={{ flex: 1 }}>{firstName(e.name)}</span><span>{e.score}</span>
            </div>
          )) : <div style={{ fontSize: "3vw", fontWeight: 800 }}>The board is empty – who’s first?</div>}
        </div>
      </section>
      <section style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: "3vh" }}>
        <div style={{ fontSize: "5vw", fontWeight: 900, lineHeight: 1 }}>Scan.<br />Play.<br />Get on the board.</div>
        <div style={{ fontSize: "1.8vw", opacity: .8 }}>Scan the QR code on any lane before your game. No app needed – your stats are saved.</div>
      </section>
    </div>
  );
}
