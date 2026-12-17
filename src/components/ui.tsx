"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/** Re-fetch the server page every few seconds (used while a game is still running). */
export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => { const t = setInterval(() => router.refresh(), seconds * 1000); return () => clearInterval(t); }, [router, seconds]);
  return null;
}

/** Native share sheet on phones, copy-link fallback elsewhere. Records a result_shared event. */
export function ShareButton({ url, title, text, sessionId }: { url: string; title: string; text: string; sessionId?: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  async function share() {
    fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "result_shared", sessionId }) }).catch(() => {});
    try {
      if (navigator.share) { await navigator.share({ title, text, url }); return; }
      await navigator.clipboard.writeText(url); setMsg("Link copied");
    } catch { /* user cancelled */ }
  }
  return <><button className="btn" onClick={share}>Share my result</button>{msg && <p className="sm mut" role="status" style={{ textAlign: "center" }}>{msg}</p>}</>;
}

export function LogoutButton() {
  const router = useRouter();
  return <button className="btn gh" onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); router.push("/"); router.refresh(); }}>Log out</button>;
}

/** Tiny line chart for the average trend. */
export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return <p className="sm mut">Play a couple more games to see your trend.</p>;
  const w = 320, h = 90, min = Math.min(...values) - 2, max = Math.max(...values) + 2;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - ((v - min) / (max - min)) * h] as const);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  const last = pts[pts.length - 1]!;
  return (
    <svg viewBox={`-4 -6 ${w + 8} ${h + 12}`} style={{ width: "100%", display: "block" }} role="img" aria-label={`Average trend over your last ${values.length} games`}>
      <path d={`${d}L${w} ${h}L0 ${h}Z`} fill="var(--acc)" opacity=".12" />
      <path d={d} fill="none" stroke="var(--acc)" strokeWidth="3" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r="5" fill="var(--acc)" />
    </svg>
  );
}
