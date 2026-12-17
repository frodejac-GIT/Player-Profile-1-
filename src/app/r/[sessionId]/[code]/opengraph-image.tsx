import { ImageResponse } from "next/og";
import { avg, firstName, ordinal } from "@/lib/format";
import { gameResult } from "@/server/stats";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "FlyBY result";

export default async function Image({ params }: { params: Promise<{ sessionId: string; code: string }> }) {
  const { sessionId, code } = await params;
  const g = /^[0-9a-f-]{36}$/i.test(sessionId) ? await gameResult(sessionId, null).catch(() => null) : null;
  const p = g?.ranking.find((r) => r.code === code);
  const head = p ? `${firstName(p.name)} ${p.rank === 1 ? "WON" : `FINISHED ${ordinal(p.rank).toUpperCase()}`}` : "FLYBY";
  const stats: [string, string][] = p ? [[avg(p.average), "AVERAGE"], [String(p.count180), "180s"], [String(p.highestCheckout || "–"), "CHECKOUT"]] : [];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", padding: 64, background: "linear-gradient(150deg,#ff5b3a,#7a1d0c)", color: "#fff" }}>
        <div style={{ display: "flex", fontSize: 30, fontWeight: 800, letterSpacing: 2 }}>{`FLYBY · ${(g?.venue ?? "").toUpperCase()}`}</div>
        <div style={{ display: "flex", fontSize: 96, fontWeight: 900, marginTop: "auto", lineHeight: 1 }}>{head}</div>
        <div style={{ display: "flex", gap: 80, marginTop: 40 }}>
          {stats.map(([v, l]) => (
            <div key={l} style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: 88, fontWeight: 900, lineHeight: 1 }}>{v}</div>
              <div style={{ display: "flex", fontSize: 26, fontWeight: 700, opacity: .85 }}>{l}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
