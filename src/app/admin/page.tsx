import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { pilotFunnel } from "@/server/stats";
import { db, schema } from "@/db/client";
import { eq } from "drizzle-orm";
import { features } from "@/lib/features";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pilot dashboard", robots: { index: false } };

function allowed(token: string | undefined) {
  const want = env().ADMIN_TOKEN;
  if (!want || !token) return false;
  const a = Buffer.from(token), b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Pilot dashboard: are players scanning, saving and coming back? Protected by ADMIN_TOKEN. */
export default async function Admin({ searchParams }: { searchParams: Promise<{ token?: string; days?: string }> }) {
  const sp = await searchParams;
  if (!allowed(sp.token)) notFound();
  const days = Math.min(365, Math.max(1, Number(sp.days) || 30));
  const f = await pilotFunnel(days);
  const lanes = await db().select({ id: schema.machines.id, lane: schema.machines.lane, venue: schema.venues.name, venueId: schema.venues.id })
    .from(schema.machines).innerJoin(schema.venues, eq(schema.venues.id, schema.machines.venueId)).orderBy(schema.machines.lane);
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
  const funnel: [string, number][] = [
    ["Players who joined by QR", f.joins.players],
    ["Opened their result", f.viewed.players],
    ...(features.replays ? [["Opened their replay", f.replaysOpened.players] as [string, number]] : []),
    ["Shared their result", f.shared.players],
    ["Saved a profile", f.saved.players],
  ];
  const maxHour = Math.max(1, ...f.byHour.map((h) => h.games));

  return (
    <main style={{ maxWidth: 760 }}>
      <p className="mut sm">Last {days} days · <a className="acc" href={`?token=${encodeURIComponent(sp.token!)}&days=7`}>7</a> · <a className="acc" href={`?token=${encodeURIComponent(sp.token!)}&days=30`}>30</a> · <a className="acc" href={`?token=${encodeURIComponent(sp.token!)}&days=90`}>90</a> days</p>
      <h1>Pilot dashboard</h1>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10 }}>
        {[[f.games.n, "Games played"], [f.profiles.total, "Player profiles"], [f.profiles.saved, "Saved (verified)"], [f.profiles.marketing, "Marketing opt-ins"], [`${pct(f.repeat.returning, f.repeat.players)}%`, "Came back another day"]].map(([v, l]) => (
          <div key={String(l)} className="card"><div style={{ fontWeight: 900, fontSize: 30 }}>{v}</div><span className="sm mut">{l}</span></div>
        ))}
      </div>
      <div className="card">
        <h2 style={{ marginBottom: 10 }}>Adoption funnel</h2>
        {funnel.map(([l, n]) => (
          <div key={l} style={{ margin: "10px 0" }}>
            <div className="sm" style={{ display: "flex", justifyContent: "space-between" }}><span>{l}</span><b>{n} <span className="mut">({pct(n, f.joins.players)}%)</span></b></div>
            <div className="bar" style={{ marginTop: 6 }}><i style={{ width: `${pct(n, f.joins.players)}%` }} /></div>
          </div>
        ))}
      </div>
      <div className="card">
        <h2 style={{ marginBottom: 10 }}>Games by hour</h2>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 4, height: 120 }}>
          {Array.from({ length: 24 }, (_, h) => { const g = f.byHour.find((x) => x.hour === h)?.games ?? 0; return <i key={h} title={`${h}:00 – ${g} games`} style={{ flex: 1, height: `${(g / maxHour) * 100}%`, minHeight: 2, background: g ? "var(--acc)" : "var(--s2)", borderRadius: 4 }} />; })}
        </div>
        <div className="sm mut" style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}><span>00</span><span>12</span><span>23</span></div>
      </div>
      <p className="sm mut">Raw events are in the <code>events</code> table for deeper analysis (export to a spreadsheet or BI tool).</p>
      <div className="card">
        <h2 style={{ marginBottom: 6 }}>Machines</h2>
        <p className="sm mut">Give the machine ID and the signing secret to the FlyBY machine team. The TV screen link goes on the venue screen.</p>
        {lanes.map((m) => (
          <div key={m.id} className="row" style={{ flexWrap: "wrap" }}>
            <span><b>{m.venue} · lane {m.lane}</b></span>
            <span className="sm"><code>{m.id}</code> · <a className="acc" href={`/venue/${m.venueId}/screen`}>TV screen</a></span>
          </div>
        ))}
      </div>
    </main>
  );
}
