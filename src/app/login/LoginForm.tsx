"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useAction } from "@/components/ActionForm";

/** Passwordless login: email (or phone, once SMS is on) → 6-digit code. A guest on this phone is upgraded, keeping all stats. */
export default function LoginForm({ smsLogin }: { smsLogin: boolean }) {
  return <Suspense><Login smsLogin={smsLogin} /></Suspense>;
}

function Login({ smsLogin }: { smsLogin: boolean }) {
  const label = smsLogin ? "Email or mobile number" : "Your email";
  const [step, setStep] = useState<"dest" | "code">("dest");
  const [dest, setDest] = useState("");
  const [code, setCode] = useState("");
  const [marketing, setMarketing] = useState(false);
  const next = useSearchParams().get("next");
  const target = next && next.startsWith("/") && !next.startsWith("//") ? next : "/me";
  const { busy, error, run } = useAction();
  const router = useRouter();

  return (
    <main>
      <h1>{step === "dest" ? "Log in or save your stats" : "Enter your code"}</h1>
      <p className="mut">{step === "dest" ? "We’ll send you a one-time code. No password needed." : `We sent a 6-digit code to ${dest}.`}</p>
      <form style={{ display: "grid", gap: 12 }} onSubmit={(e) => {
        e.preventDefault();
        if (step === "dest") run("/api/auth/otp/request", { destination: dest }, () => setStep("code"));
        else run("/api/auth/otp/verify", { destination: dest, code, marketingOptIn: marketing }, () => { router.push(target); router.refresh(); });
      }}>
        {step === "dest"
          ? <input className="in" aria-label={label} placeholder={label} type={smsLogin ? "text" : "email"} autoComplete="email" value={dest} onChange={(e) => setDest(e.target.value)} autoFocus />
          : <input className="in" aria-label="Verification code" inputMode="numeric" maxLength={6} placeholder="123456" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} autoFocus style={{ letterSpacing: ".4em", fontSize: 22, fontWeight: 800 }} />}
        {step === "dest" && (
          <label className="sm" style={{ display: "flex", gap: 10, alignItems: "flex-start", cursor: "pointer" }}>
            <input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} style={{ width: 20, height: 20, accentColor: "var(--acc)", marginTop: 2 }} />
            <span>Send me offers and competitions from FlyBY venues. <span className="mut">You can change this any time.</span></span>
          </label>
        )}
        {error && <p className="err" role="alert">{error}</p>}
        <button className="btn" disabled={busy}>{busy ? "…" : "Next"}</button>
        {step === "code" && <button type="button" className="btn gh" onClick={() => { setStep("dest"); setCode(""); }}>{smsLogin ? "Use another email or number" : "Use another email"}</button>}
      </form>
      <p className="sm mut">By continuing you accept the terms and privacy policy. We store your games and stats so you can see them at any FlyBY venue.</p>
    </main>
  );
}
