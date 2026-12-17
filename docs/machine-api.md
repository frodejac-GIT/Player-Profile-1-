# FlyBY machine ↔ platform contract (v0 – to agree with the machine software team)

All machine requests are JSON over HTTPS with an HMAC signature:

```
X-FlyBY-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256(secret, "<t>.<raw body>")>
```

Requests older than 5 minutes are rejected. Today one shared secret (`MACHINE_SIGNING_SECRET`) is used;
production must use **one key per machine** (`machines.signing_key_id`) with rotation.
Reference implementation: `signMachineEvent` / `verifyMachineEvent` in `src/domain/sessionToken.ts`,
and a working client in `scripts/simulate-machine.ts`.

## 1. Open a session – when a group sets up a game

`POST /api/machine/sessions`
```json
{ "machineId": "uuid", "game": "501", "maxPlayers": 4 }
```
→ `201 { "sessionId": "uuid", "joinUrl": "https://…/join/<token>" }`

Render `joinUrl` as a QR code on the screen for the whole setup phase. The token expires after 15 minutes;
open a new session if the group takes longer. Seats are given in join order (1, 2, 3…).

**Still to design:** a push channel (websocket/SSE) so the screen shows names as players join.

## 2. Events – during and after the game

`POST /api/machine/events` (idempotent: the machine may retry the same event safely)

```json
{ "type": "game.started", "sessionId": "uuid", "game": "501", "at": "2026-12-16T19:31:00Z" }
```
```json
{ "type": "game.finished", "sessionId": "uuid", "at": "…",
  "results": [ { "seat": 1, "rank": 1, "average": 61.2, "darts": 45, "count180": 1, "highestCheckout": 121, "stats": { "trebles": 14 } } ] }
```
```json
{ "type": "replay.ready", "sessionId": "uuid", "seat": 1, "storageKey": "replays/<session>/seat1.mp4", "durationSeconds": 14, "highlight": "180 in leg 3" }
```

Seats without a joined player are ignored (their scores are not stored).

**v1:** replays are switched off (`FEATURE_REPLAYS=false`). The platform accepts `replay.ready` and ignores it, so the machine can add it later without a new contract.
Replays are uploaded by the machine to object storage first; the platform only stores the key and serves
signed URLs. Retention: 90 days unless the player saves the clip.

## Open questions for the machine team
- Can the machine reach the internet reliably at every venue? Offline queue + retry policy?
- Which stats can the camera system produce per game type (Cricket MPR, trebles, doubles %)?
- Video: format, length, where it's uploaded, and consent signage at the lane.
- How the machine learns its `machineId` and key (provisioning).
