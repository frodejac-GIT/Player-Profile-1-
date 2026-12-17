import { SignJWT, jwtVerify } from "jose";
import { createHmac, timingSafeEqual } from "node:crypto";

// --- QR join tokens -------------------------------------------------------
// The machine screen shows a QR with a short-lived signed token for its open session.
// Scanning opens /join/<token> in the phone's browser – no app needed.

const key = (secret: string) => new TextEncoder().encode(secret);

export async function createJoinToken(sessionId: string, secret: string, ttlSeconds = 15 * 60): Promise<string> {
  return new SignJWT({ sid: sessionId }).setProtectedHeader({ alg: "HS256" }).setIssuedAt()
    .setExpirationTime(`${ttlSeconds}s`).setAudience("flyby-join").sign(key(secret));
}

export async function verifyJoinToken(token: string, secret: string): Promise<{ sessionId: string } | null> {
  try {
    const { payload } = await jwtVerify(token, key(secret), { audience: "flyby-join", algorithms: ["HS256"] });
    return typeof payload.sid === "string" ? { sessionId: payload.sid } : null;
  } catch { return null; }
}

// --- Machine → server event signatures ----------------------------------
// Header: X-FlyBY-Signature: t=<unix seconds>,v1=<hex hmac-sha256 of "t.body">

export function signMachineEvent(body: string, secret: string, t = Math.floor(Date.now() / 1000)): string {
  const v1 = createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");
  return `t=${t},v1=${v1}`;
}

export function verifyMachineEvent(body: string, header: string | null, secret: string, now = Date.now(), toleranceSeconds = 300): boolean {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(",").map((kv) => kv.split("=") as [string, string]));
  const t = Number(parts.t);
  if (!parts.v1 || !Number.isFinite(t) || Math.abs(now / 1000 - t) > toleranceSeconds) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${body}`).digest();
  const given = Buffer.from(parts.v1, "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}
