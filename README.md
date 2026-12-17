# FlyBY Player Profile

The connected player platform for FlyBY: scan the QR code at the machine, play, and keep your stats,
rankings and friends – at every FlyBY venue worldwide. No app download needed.

**Status:** foundation / MVP backbone. The core flows work end to end against a real database with
mock providers. Clickable design prototype: <https://claude.ai/artifact/EbUtscdgzfAs56FbwQYYP9>

## What works today

| Flow | Where |
|---|---|
| Machine opens a session and shows a QR code (signed, short-lived token) | `POST /api/machine/sessions`, `src/server/sessions.ts` |
| Phone joins from the QR in any browser – guest or logged in, seat assignment with row locking | `/join/[token]`, `POST /api/join/[token]` |
| Machine sends results (HMAC-signed, idempotent, points awarded once). Replay events are accepted but ignored until `FEATURE_REPLAYS=true` | `POST /api/machine/events`, `src/server/machineEvents.ts` |
| Passwordless login (SMS/email code); a guest is upgraded and keeps all stats | `/login`, `/api/auth/otp/*` |
| Global Player ID `FLY-XXXX-XXXX` with a check character | `src/domain/playerCode.ts` |
| Invites: open link or closed list, host pays or split, book now or reserve until N join, deadline release | `/api/invites`, `/i/[id]`, `src/domain/invite.ts` |
| Rich link previews for Facebook/Messenger/WhatsApp (Open Graph + generated image) | `src/app/i/[id]/opengraph-image.tsx` |
| Food orders: only the booker can order to the table tab, others order on their own tab | `POST /api/orders`, `src/server/bills.ts` |
| Split the bill (even or by item, exact to the øre) and send fun chip-in requests: Vipps → SMS → email | `POST /api/tabs/[id]/split`, `src/domain/billSplit.ts`, `src/domain/chipIn.ts` |
| Leaderboard ranking with ties, weekly/monthly windows in venue time | `src/domain/leaderboard.ts` |

### Pilot (phase 1) – live data collection

| Screen | URL |
|---|---|
| After-game: result, points, share, "Save your stats" (replay button appears when `FEATURE_REPLAYS=true`) | `/game/[sessionId]` (opened from "Follow my game" after joining) |
| Public shareable result with link preview image | `/r/[sessionId]/[playerCode]` |
| My stats: average, win rate, best checkout, 180s, trend, history | `/me` |
| Venue leaderboard (week / month / all time) | `/leaderboard/[venueId]` |
| TV screen for the venue (auto-refreshes) | `/venue/[venueId]/screen` |
| Pilot dashboard: funnel, profiles, consent, return rate, games by hour | `/admin?token=<ADMIN_TOKEN>` |

Every step is recorded in the `events` table: `qr_join`, `game_finished`, `result_viewed`,
`result_shared`, `profile_saved` (with marketing consent), `stats_viewed`, `leaderboard_viewed`.

## Lean v1 (what's switched on)

To get the pilot running fast, v1 is the player loop only: **scan → play → result → profile → leaderboard**.
Players register on the web page with an **email code** (no app, no password) and see their stats from any
phone or computer. They can **edit their name** on the profile. Everything else stays in the code behind
switches in `src/lib/features.ts` and returns 404 while off (`src/proxy.ts`):

| Switch | Default | Turns on |
|---|---|---|
| `FEATURE_ACCOUNTS` | on | Email-code login, "Save your stats", Global Player ID |
| `FEATURE_SMS_LOGIN` | off | Login code by SMS (add an SMS adapter in `src/integrations/messaging.ts`) |
| `FEATURE_INVITES` | off | Invites, RSVP, reservations |
| `FEATURE_PAYMENTS` | off | Food orders, table tab, bill split, Vipps |
| `FEATURE_REPLAYS` | off | Video replays |

## Go live (Vercel + Neon + Resend)

1. Put this folder in a private GitHub repository.
2. **Neon** (neon.tech): create a project in an EU region and copy the *pooled* connection string.
3. **Resend** (resend.com): create an API key. To send from your own address, verify your domain there.
4. **Vercel** (vercel.com): "Add New → Project", import the repository, region Frankfurt/Stockholm, and add these
   Environment Variables: `DATABASE_URL` (Neon), `SESSION_SECRET` (48+ random characters), `MACHINE_SIGNING_SECRET`
   (20+ random characters), `ADMIN_TOKEN` (20+ random characters), `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`,
   `EMAIL_FROM`, and after the first deploy `APP_URL` (the site address), then redeploy.
5. Every deploy runs the database migrations and creates Oche Oslo / lane 3 the first time (`vercel-build`).
   Open `/admin?token=<ADMIN_TOKEN>` to see the machine ID and the TV screen link.
6. Give the machine team the machine ID, `MACHINE_SIGNING_SECRET`, the site address and `docs/machine-api.md`.

## Run it locally

```bash
cp .env.example .env.local        # fill in SESSION_SECRET etc.
docker compose up -d              # Postgres on :5432
npm install
npm run db:migrate                # apply drizzle/ migrations
npm run db:seed                   # Oche Oslo + machine on lane 3 (prints MACHINE_ID)
npm run dev                       # http://localhost:3000
MACHINE_ID=<id> npm run simulate:machine   # pretend to be a FlyBY machine
```

Mock providers print SMS, emails and payment requests in the server console (including login codes).

## Checks

```bash
npm run typecheck   # TypeScript strict
npm test            # unit tests for all domain rules (Vitest)
npm run build       # production build
npm run test:e2e    # 40 end-to-end checks of every feature – start the app with FEATURE_INVITES, FEATURE_PAYMENTS and FEATURE_SMS_LOGIN set to true
node --env-file=.env.local tests/e2e-pilot.mjs   # 45 checks of the lean v1 pilot loop (default switches)
```

CI runs typecheck, tests and build on every push (`.github/workflows/ci.yml`).

## Stack

Next.js 16 (App Router) · React 19 · TypeScript (strict) · Postgres + Drizzle ORM · Zod · jose · Vitest.
Web-first (PWA) so players never need to download anything; native apps can reuse the same API later.

## Project layout

```
src/
  domain/        pure business rules – no I/O, fully unit tested
  server/        use-cases that combine domain rules with the database and integrations
  integrations/  machine contract, payments (Vipps MobilePay), SMS/email – each with a mock
  app/           pages (join, invite, pay, login, home) and API routes
  db/            Drizzle schema, client, seed
drizzle/         SQL migrations
docs/            architecture, machine API contract, roadmap
```

## Before production – must do

See `docs/roadmap.md` for the full list. The big ones:
1. **Machine integration** with the FlyBY software team, per-machine signing keys (`docs/machine-api.md`).
   Video replays are **not in v1** – they are behind `FEATURE_REPLAYS` and need camera capture + storage first.
2. **Vipps MobilePay** merchant agreement, webhook signature verification, capture flow; card/Swish/MobilePay for other markets.
3. **Real SMS/email providers** and the venue **booking** and **POS** integrations.
4. **GDPR**: DPIA, privacy policy, data processing agreements with venues, data export (replay consent later).
5. Security review/pentest, rate limiting with Redis, monitoring and backups.
