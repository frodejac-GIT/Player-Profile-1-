import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { env } from "./env";

// Passwordless auth: one-time codes by SMS/email, then an httpOnly session cookie.
const COOKIE = "flyby_session";
const key = () => new TextEncoder().encode(env().SESSION_SECRET);

export async function setSession(playerId: string) {
  const jwt = await new SignJWT({ pid: playerId }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("90d").sign(key());
  (await cookies()).set(COOKIE, jwt, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 90 });
}

export async function clearSession() { (await cookies()).delete(COOKIE); }

export async function currentPlayerId(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    return typeof payload.pid === "string" ? payload.pid : null;
  } catch { return null; }
}

export const OTP_TTL_MS = 10 * 60_000;
export const OTP_MAX_ATTEMPTS = 5;
export const newOtpCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");
export const hashOtp = (destination: string, code: string) =>
  createHash("sha256").update(`${env().SESSION_SECRET}:${destination}:${code}`).digest("hex");
export function otpMatches(storedHash: string, destination: string, code: string) {
  const a = Buffer.from(storedHash, "hex"), b = Buffer.from(hashOtp(destination, code), "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Normalise an email or Norwegian/international phone number. Returns null if neither. */
export function normalizeDestination(input: string): { kind: "email" | "phone"; value: string } | null {
  const v = input.trim();
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return { kind: "email", value: v.toLowerCase() };
  const digits = v.replace(/[\s()-]/g, "");
  if (/^\+\d{8,15}$/.test(digits)) return { kind: "phone", value: digits };
  if (/^\d{8}$/.test(digits)) return { kind: "phone", value: `+47${digits}` };
  return null;
}
