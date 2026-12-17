"use client";
import { useState } from "react";

const MESSAGES: Record<string, string> = {
  name_required: "Add your name so the others know who’s coming.",
  not_logged_in: "Scan the QR code on a FlyBY screen to get a profile first.",
  session_expired: "This game has ended. Scan the QR code on the screen again.",
  session_full: "This game is full.",
  full: "The list is full.",
  not_invited: "This is a private invite.",
  closed: "This invite is no longer open.",
  wrong_code: "That code isn’t right – try again.",
  code_expired: "The code has expired. Ask for a new one.",
  invalid_destination: "Check your email or phone number.",
  use_email: "Use your email for now – login by text message is coming soon.",
  too_many_requests: "Too many tries – wait a moment.",
};

/** Small helper: POST JSON to an API route and show friendly errors. */
export async function postJson<T>(url: string, body: unknown): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return res.ok ? { ok: true, data: data as T } : { ok: false, error: MESSAGES[data.error as string] ?? "Something went wrong. Try again." };
}

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run<T>(url: string, body: unknown, onOk: (d: T) => void) {
    setBusy(true); setError(null);
    const r = await postJson<T>(url, body);
    setBusy(false);
    if (r.ok) onOk(r.data); else setError(r.error);
  }
  return { busy, error, run };
}
