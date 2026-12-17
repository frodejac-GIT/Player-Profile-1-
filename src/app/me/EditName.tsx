"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAction } from "@/components/ActionForm";
import { MAX_NAME_LENGTH } from "@/domain/displayName";

/** Player name as the page title, with a small "Edit" that turns it into a form. */
export default function EditName({ name }: { name: string }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const { busy, error, run } = useAction();
  const router = useRouter();

  if (!editing) return (
    <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
      <h1 style={{ overflowWrap: "anywhere" }}>{name}</h1>
      <button type="button" className="link" onClick={() => { setValue(name); setEditing(true); }} aria-label="Edit your name">Edit</button>
    </div>
  );

  return (
    <form style={{ display: "grid", gap: 10 }} onSubmit={(e) => {
      e.preventDefault();
      run("/api/me/name", { displayName: value }, () => { setEditing(false); router.refresh(); });
    }}>
      <label className="sm mut" htmlFor="display-name">Name on the scoreboard</label>
      <input id="display-name" className="in" maxLength={MAX_NAME_LENGTH} value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
      {error && <p className="err" role="alert">{error}</p>}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <button type="button" className="btn gh" onClick={() => setEditing(false)}>Cancel</button>
        <button className="btn" disabled={busy || !value.trim() || value.trim() === name}>{busy ? "Saving…" : "Save"}</button>
      </div>
    </form>
  );
}
