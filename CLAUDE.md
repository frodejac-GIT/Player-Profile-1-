# Working on this repo (for Claude Code and humans)

## Commands
- `npm run dev` – local app (needs `.env.local` + Postgres from `docker compose up -d`)
- `npm run typecheck && npm test && npm run build` – run all three before saying something is done
- `npm run db:generate` after changing `src/db/schema.ts`, then `npm run db:migrate`
- `npm run test:e2e` – end-to-end against a running app and a freshly migrated + seeded DB

## Architecture rules
- Business rules live in `src/domain/` as pure functions with unit tests in `domain.test.ts`. No database or network there.
- `src/server/` holds use-cases (DB + integrations). Route handlers in `src/app/api/` only parse input (Zod), check auth, call a use-case.
- Wrap every route handler in `handler()` from `src/lib/http.ts`; throw `HttpError(status, code)` for expected failures. Error codes are snake_case and mapped to friendly text in `src/components/ActionForm.tsx`.
- External services go behind an interface in `src/integrations/` with a mock implementation selected by env.
- Money is integer øre everywhere (`src/domain/money.ts`). Never use floats for money. Splits must add up exactly (`allocate`).
- Machine endpoints must verify `X-FlyBY-Signature` and be idempotent – machines retry.
- Guests are real players with `isGuest = true`; upgrading keeps the same player id so stats are never lost.
- Never mark a payment paid from a user request in production – only from a verified provider webhook.

## Product rules (from the strategy and prototype)
- **Lean v1:** only the player loop is on. Invites, payments, SMS login and replays sit behind switches in `src/lib/features.ts`;
  add the paths of any new switchable feature to `featurePaths` so `src/proxy.ts` hides them while off. Login in v1 is by email code.
- v1 has **no video replays**. Keep replay code behind `features.replays` (`src/lib/features.ts`, env `FEATURE_REPLAYS`) and never show replay text when it is off.
- Joining a game must work from a phone browser with no app and no password.
- Only the player who booked can order to, and split, the table tab. Everyone else orders on their own tab.
- Chip-in channel priority: Vipps (Swish/MobilePay abroad) → SMS → email; also post in the app chat.
- Reserved bookings confirm automatically when `minPlayers` say "going"; guests are charged only once confirmed; if the deadline passes first the reservation is released and nobody pays.
- Design reference: the clickable prototype linked in README. Brand: near-black, light cream, one warm accent (#FF5B3A), Archivo.

## Style
- TypeScript strict, no `any`. Small files. Comments explain *why*.
- UI text in English, short and friendly. Accessible: labels on inputs, 44px targets, visible focus.
