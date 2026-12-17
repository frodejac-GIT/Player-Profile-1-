import type { Metadata } from "next";
import Link from "next/link";
import { avg, firstName, ordinal } from "@/lib/format";
import { gameResult } from "@/server/stats";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ sessionId: string; code: string }> };

async function load({ params }: Props) {
  const { sessionId, code } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return null;
  const g = await gameResult(sessionId, null);
  const p = g?.ranking.find((r) => r.code === code);
  return g && p ? { g, p } : null;
}

// Public, shareable result card – the link preview is what friends see in their feed or chat.
export async function generateMetadata(props: Props): Promise<Metadata> {
  const d = await load(props).catch(() => null);
  if (!d) return { title: "FlyBY result" };
  const title = `${firstName(d.p.name)} ${d.p.rank === 1 ? "won" : `finished ${ordinal(d.p.rank)}`} at ${d.g.venue} 🎯`;
  const description = `${d.g.game} · ${avg(d.p.average)} average · ${d.p.count180} × 180. Scan any FlyBY to play.`;
  return { title, description, robots: { index: false }, openGraph: { title, description }, twitter: { card: "summary_large_image", title, description } };
}

export default async function SharedResult(props: Props) {
  const d = await load(props);
  if (!d) return <main><h1>Result not found</h1></main>;
  const { g, p } = d;
  return (
    <main>
      <span className="tag">{g.game} · {g.venue}</span>
      <h1>{firstName(p.name)} {p.rank === 1 ? "won! 🏆" : `finished ${ordinal(p.rank)}`}</h1>
      <section className="hero" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", textAlign: "center" }}>
        {[[avg(p.average), "Average"], [String(p.count180), "180s"], [String(p.highestCheckout || "–"), "Checkout"]].map(([v, l]) => (
          <div key={l}><div style={{ fontWeight: 900, fontSize: 34, lineHeight: 1 }}>{v}</div><span className="sm">{l}</span></div>
        ))}
      </section>
      <p className="mut">Think you can beat that? Scan the QR code on any FlyBY screen – no app needed.</p>
      <Link className="btn" href="/">What is FlyBY?</Link>
    </main>
  );
}
