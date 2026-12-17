# Architecture

```
 FlyBY machine ──signed HTTPS──▶  /api/machine/*  ─┐
                                                   │      ┌──────────────┐
 Phone browser (QR, invite link, pay link) ──────▶ Next.js app ──▶ Postgres │
                                                   │      └──────────────┘
                                                   ├──▶ Vipps MobilePay (payment requests, webhooks)
                                                   ├──▶ SMS / email provider
                                                   ├──▶ Venue booking system   (to build)
                                                   └──▶ Venue POS / till       (to build)
```

## Key decisions
- **Web first.** The QR code opens a normal web page, so a first-time player is in the game in seconds.
  A PWA can be added to the home screen; native apps can come later on the same API.
- **Guests are real players.** A guest row is created on join (`players.is_guest = true`) and stored in an
  httpOnly cookie. Logging in with a code upgrades the same row, so nothing is lost.
- **Pure domain layer.** Rules that matter to customers and money (splits, invite confirmation, channel
  fallback, ranking, player IDs) are pure and unit tested.
- **Integrations behind interfaces** with mocks, chosen by env vars – the whole system runs locally.
- **Money in øre**, splits allocate every øre.
- **Security basics in place:** signed machine events, short-lived signed QR tokens, unguessable invite slugs,
  rate limiting on public endpoints, OTP attempts capped, secure cookies, security headers, production
  refuses to mark payments paid without a verified provider.

## Data model (src/db/schema.ts)
venues · machines · players · otp_codes · game_sessions · session_players · results · replays ·
bookings · invites · invite_responses · tabs · order_items · bill_splits · chip_ins · friendships · teams · team_members

## Hosting suggestion
EU region (GDPR): e.g. Vercel/Fly.io/Azure for the app, managed Postgres (Neon, Supabase, Azure, RDS),
S3-compatible object storage for replays, Sentry for errors, Upstash/Redis for rate limits and queues.
