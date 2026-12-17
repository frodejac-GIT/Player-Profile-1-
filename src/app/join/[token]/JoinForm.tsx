"use client";
import { useState } from "react";
import Link from "next/link";
import { useAction } from "@/components/ActionForm";

export default function JoinForm({ token, known }: { token: string; known: boolean }) {
  const [name, setName] = useState("");
  const [joined, setJoined] = useState<{ seat: number; sessionId: string } | null>(null);
  const { busy, error, run } = useAction();

  if (joined) return (
    <>
      <div className="card" style={{ textAlign: "center" }}>
        <h2>You’re player {joined.seat} 🎯</h2>
        <p className="mut sm">Look at the screen – your name is on the scoreboard. Your result appears on the next page when the game ends.</p>
      </div>
      <Link className="btn" href={`/game/${joined.sessionId}`}>Follow my game</Link>
    </>
  );

  return (
    <form onSubmit={(e) => { e.preventDefault(); run<{ seat: number; sessionId: string }>(`/api/join/${token}`, known ? {} : { guestName: name }, (d) => setJoined(d)); }} style={{ display: "grid", gap: 12 }}>
      {!known && <input className="in" aria-label="Name on screen" placeholder="Name on screen" maxLength={20} value={name} onChange={(e) => setName(e.target.value)} autoFocus />}
      {error && <p className="err" role="alert">{error}</p>}
      <button className="btn" disabled={busy || (!known && !name.trim())}>{busy ? "Joining…" : "Join game"}</button>
    </form>
  );
}
