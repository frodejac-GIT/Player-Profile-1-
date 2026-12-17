"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAction } from "@/components/ActionForm";

export default function RsvpForm({ id, full, price }: { id: string; full: boolean; price: string | null }) {
  const [name, setName] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const { busy, error, run } = useAction();
  const router = useRouter();
  const send = (response: "going" | "maybe" | "no") =>
    run(`/api/invites/${id}/respond`, { response, guestName: name || undefined }, () => {
      setDone(response === "going" ? "You’re in! 🎉 We’ll remind you the day before." : response === "maybe" ? "Marked as maybe." : "Thanks for letting them know.");
      router.refresh();
    });

  if (done) return <div className="card" style={{ textAlign: "center" }}><h2>{done}</h2></div>;
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <input className="in" aria-label="Your name" placeholder="Your name" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} />
      {error && <p className="err" role="alert">{error}</p>}
      <button className="btn" disabled={busy || full} onClick={() => send("going")}>{full ? "The list is full" : `I’m in${price ? ` · ${price}` : ""}`}</button>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <button className="btn gh" disabled={busy} onClick={() => send("maybe")}>Maybe</button>
        <button className="btn gh" disabled={busy} onClick={() => send("no")}>Can’t make it</button>
      </div>
    </div>
  );
}
