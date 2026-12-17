# Roadmap: from foundation to launch

Each item maps to screens in the clickable prototype.

## Phase 1 – MVP pilot at one venue (Oche Oslo)
Lean v1 (Dec 2026): only the player loop is switched on – join, result, profile (with name edit), email-code login,
venue leaderboard and pilot dashboard. Invites, payments, SMS login and replays are built or started but switched off.

- [x] QR session + join without app, guest profiles, seat assignment
- [x] Machine results + replays + points (contract v0)
- [x] Passwordless login, guest upgrade, Global Player ID
- [ ] Machine integration with the real FlyBY software (`docs/machine-api.md` open questions)
- [ ] Live join on the machine screen (SSE/websocket)
- [x] Post-game screen: result, points, share page + image (no replays in v1)
- [x] My stats: totals, trend, game history
- [x] Venue leaderboard (weekly / monthly / all-time) + TV venue screen
- [ ] City / national / global leaderboards (add caching)
- [x] Pilot analytics: events table + dashboard (funnel, consent, return rate, games by hour)

- [x] Real email provider (Resend) for login codes; players can edit their name
- [ ] Real SMS provider (then `FEATURE_SMS_LOGIN=true`), Redis rate limiting, Sentry, backups
- [ ] GDPR: DPIA, privacy policy, consent for replays and marketing, data export + delete
- [ ] Usability test with 5–8 players, then pilot

## Phase 2 – Social and booking (v1)
- [ ] Video replays: camera capture on the machine, S3-compatible EU storage (`src/integrations/storage.ts`), consent signage, then set `FEATURE_REPLAYS=true`
- [x] Invites: open/closed, pay options, reserve-until-N, OG link previews (backend + share page)
- [x] Table tab rules, bill split, chip-in messages with channel fallback (backend)
- [ ] Vipps MobilePay: merchant agreement, ePayment push + redirect flows, webhook signature, capture, refunds
- [ ] Booking integration with the venues' booking system (availability, holds for reservations, release job at deadline)
- [ ] Charge split-pay guests when a reservation confirms; refund if cancelled
- [ ] POS integration for food orders and prices; lane pad ordering
- [ ] Friends, teams, chat, challenges, notifications (push via PWA / native)
- [ ] Achievements, badges, rewards, loyalty streaks

## Phase 3 – Connected gaming (v2)
- [ ] Venue vs venue battles, online matchmaking, international leagues, tournaments
- [ ] Operator dashboard: retention, off-peak use, targeted promotions, corporate events, staff sign-ups
- [ ] Native iOS/Android apps on the same API; multi-currency (NOK, SEK, DKK, GBP, CAD…)
