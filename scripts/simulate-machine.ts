// Pretends to be a FlyBY machine: opens a session (prints the QR join URL), waits for you to
// join from your phone, then sends signed game.started / game.finished / replay.ready events.
// Run: MACHINE_ID=<uuid from seed> npm run simulate:machine
import { createInterface } from "node:readline/promises";
import { signMachineEvent } from "../src/domain/sessionToken.ts";

const base = process.env.APP_URL ?? "http://localhost:3000";
const secret = process.env.MACHINE_SIGNING_SECRET ?? "change-me-machine-secret";
const machineId = process.env.MACHINE_ID;
if (!machineId) throw new Error("Set MACHINE_ID (printed by npm run db:seed)");

async function send(path: string, payload: unknown) {
  const body = JSON.stringify(payload);
  const res = await fetch(`${base}${path}`, { method: "POST", headers: { "Content-Type": "application/json", "X-FlyBY-Signature": signMachineEvent(body, secret) }, body });
  const json = await res.json();
  if (!res.ok) throw new Error(`${path} → ${res.status} ${JSON.stringify(json)}`);
  return json;
}

const { sessionId, joinUrl } = await send("/api/machine/sessions", { machineId, game: "501", maxPlayers: 4 });
console.log(`\nQR code on the screen points to:\n  ${joinUrl}\n\nOpen it on your phone (or browser), join, then press Enter here.`);
await createInterface({ input: process.stdin, output: process.stdout }).question("");

const at = () => new Date().toISOString();
await send("/api/machine/events", { type: "game.started", sessionId, game: "501", at: at() });
await send("/api/machine/events", { type: "game.finished", sessionId, at: at(), results: [
  { seat: 1, rank: 1, average: 61.2, darts: 45, count180: 1, highestCheckout: 121 },
  { seat: 2, rank: 2, average: 58.0, darts: 48, count180: 0, highestCheckout: 80 },
] });
await send("/api/machine/events", { type: "replay.ready", sessionId, seat: 1, storageKey: `replays/${sessionId}/seat1.mp4`, durationSeconds: 14, highlight: "180 in leg 3" });
console.log("Game finished – results, points and replay saved.");
process.exit(0);
