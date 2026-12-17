import type { Metadata } from "next";
import { formatNok } from "@/domain/money";
import { inviteView } from "@/server/invites";
import RsvpForm from "./RsvpForm";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };

const when = (d: Date | null) => d ? d.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Oslo" }) : "";

// Rich link preview for Messenger, Facebook, WhatsApp, iMessage… (image comes from opengraph-image.tsx)
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  try {
    const v = await inviteView((await params).id);
    const title = `${v.hostName.split(" ")[0]} invites you: ${v.theme} at ${v.venue}`;
    const description = `${when(v.startsAt)} · ${v.going.length}/${v.spots} going${v.mode === "open" ? " – tap to see who’s coming and join" : ""}`;
    return { title, description, robots: { index: false }, openGraph: { title, description, type: "website" }, twitter: { card: "summary_large_image", title, description } };
  } catch { return { title: "Invite" }; }
}

export default async function InvitePage({ params }: Props) {
  const { id } = await params;
  const v = await inviteView(id).catch(() => null);
  if (!v) return <main><h1>Invite not found</h1><p className="mut">The link may be wrong or the invite was cancelled.</p></main>;
  const need = Math.max(0, v.minPlayers - v.going.length);
  return (
    <main>
      <section className="hero">
        <span className="sm" style={{ fontWeight: 700 }}>{v.hostName.split(" ")[0]} invites you</span>
        <h1 style={{ margin: "6px 0 4px" }}>{v.theme}</h1>
        <b>{when(v.startsAt)}</b><br />
        <span className="sm">{v.venue} · {v.concept} · {v.durationMinutes} min</span>
        {v.message && <p style={{ marginTop: 12, background: "rgba(255,255,255,.3)", borderRadius: 14, padding: "10px 12px", fontWeight: 600 }}>“{v.message}”</p>}
      </section>
      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between" }} className="sm">
          <b>{`${v.going.length} of ${v.spots} going`}</b>
          {v.confirm === "reserve" && v.state === "reserved" && <span className="mut">{`${need} more to confirm`}</span>}
        </div>
        <div className="bar" style={{ marginTop: 8 }}><i style={{ width: `${Math.min(100, (v.going.length / v.spots) * 100)}%` }} /></div>
        <p className="sm mut" style={{ marginTop: 10 }}>{v.going.join(", ")}</p>
      </div>
      <div className="card sm">
        {v.pay === "host" ? <><b>{v.hostName.split(" ")[0]} pays for everyone.</b> Just show up.</>
          : <><b>Your share: {formatNok(v.sharePriceOre)}.</b> {v.confirm === "reserve" ? "You’re only charged if the booking is confirmed." : "Paid when you join."}</>}
      </div>
      {v.state === "reserved" && <div className="card sm"><b>Reserved, not booked yet.</b> Books automatically at {v.minPlayers} players.</div>}
      {v.state === "confirmed" && <div className="card sm"><b>Booking confirmed!</b> See you at the oche.</div>}
      {(v.state === "reserved" || v.state === "confirmed") && <RsvpForm id={v.id} full={v.going.length >= v.spots} price={v.pay === "split" ? formatNok(v.sharePriceOre) : null} />}
      {v.state === "released" && <div className="card sm">Not enough people joined in time, so the reservation was released. Nobody was charged.</div>}
      <p className="sm mut" style={{ textAlign: "center" }}>No app needed. Have a FlyBY profile? Your stats are linked automatically.</p>
    </main>
  );
}
