// End-to-end check of the lean pilot loop (v1: replays, invites, payments and SMS login off): scan → play → result → share → save profile by email → edit name →
// leaderboard → venue screen → pilot dashboard, and that every step is recorded as an event.
// Usage: app running (`next start > /tmp/next.log`), fresh migrated + seeded DB, ADMIN_TOKEN set:
//   MACHINE_ID=<from db:seed> node --env-file=.env.local tests/e2e-pilot.mjs
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import postgres from 'postgres';

const B = process.env.APP_URL ?? 'http://localhost:3000', SECRET = process.env.MACHINE_SIGNING_SECRET, MACHINE = process.env.MACHINE_ID;
const LOG = process.env.SERVER_LOG ?? '/tmp/next.log', ADMIN = process.env.ADMIN_TOKEN;
const sql = postgres(process.env.DATABASE_URL);
let pass = 0, failc = 0; const ok = (c, m) => { if (c) { pass++; console.log('  ✓', m); } else { failc++; console.log('  ✗', m); } };
const sign = (b) => { const t = Math.floor(Date.now() / 1000); return `t=${t},v1=${createHmac('sha256', SECRET).update(`${t}.${b}`).digest('hex')}`; };
async function call(path, { method = 'GET', body, j, headers = {} } = {}) {
  const h = { ...headers }; if (body !== undefined) h['Content-Type'] = 'application/json'; if (j?.c) h.cookie = j.c;
  const r = await fetch(B + path, { method, headers: h, body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)), redirect: 'manual' });
  const sc = r.headers.getSetCookie?.() || []; if (j && sc.length) j.c = sc.map((s) => s.split(';')[0]).join('; ');
  const ct = r.headers.get('content-type') || ''; const data = ct.includes('json') ? await r.json() : ct.includes('image') ? await r.arrayBuffer() : await r.text();
  return { status: r.status, data, headers: r.headers };
}
const machine = (p, o) => { const b = JSON.stringify(o); return call(p, { method: 'POST', body: b, headers: { 'X-FlyBY-Signature': sign(b) } }); };
const strip = (html) => html.replace(/<!-- -->/g, '');

console.log('Scan → play');
const { data: { sessionId, joinUrl } } = await machine('/api/machine/sessions', { machineId: MACHINE, game: '501', maxPlayers: 4 });
const token = joinUrl.split('/join/')[1];
const kari = { c: '' }, ola = { c: '' };
const j1 = await call('/api/join/' + token, { method: 'POST', body: { guestName: 'Kari' }, j: kari });
const j2 = await call('/api/join/' + token, { method: 'POST', body: { guestName: 'Ola' }, j: ola });
ok(j1.data.sessionId === sessionId && j2.data.seat === 2, 'two guests join; join response includes the session for "Follow my game"');
let r = await call('/game/' + sessionId, { j: kari }); ok(strip(r.data).includes('Game on!'), 'after-game page says "Game on!" while playing');
const at = new Date().toISOString();
await machine('/api/machine/events', { type: 'game.started', sessionId, game: '501', at });
await machine('/api/machine/events', { type: 'game.finished', sessionId, at, results: [
  { seat: 1, rank: 1, average: 64.3, darts: 42, count180: 1, highestCheckout: 132 }, { seat: 2, rank: 2, average: 51.8, darts: 51, count180: 0, highestCheckout: 60 }] });
await machine('/api/machine/events', { type: 'replay.ready', sessionId, seat: 1, storageKey: `replays/${sessionId}/1.mp4`, durationSeconds: 12, highlight: '180 in leg 2' });

console.log('After-game screen');
r = await call('/game/' + sessionId, { j: kari }); let h = strip(r.data);
ok(h.includes('You won! 🏆') && h.includes('64.3') && h.includes('132'), 'winner sees "You won!" with average and checkout');
ok(h.includes('+120 points'), 'shows points earned');
ok(!h.includes('replay'), 'no replay shown in v1 (feature off)');
ok(h.includes('Save your stats') && h.includes('Add your email'), 'guest is asked to save her stats with her email');
r = await call('/game/' + sessionId, { j: ola }); h = strip(r.data);
ok(h.includes('You finished 2nd'), 'second player sees 2nd');
const [{ n: clips }] = await sql`select count(*)::int n from replays where session_id = ${sessionId}`;
ok(clips === 0, 'replay events from the machine are ignored in v1');
r = await call('/api/replays/00000000-0000-0000-0000-000000000000', { j: kari }); ok(r.status === 404, 'replay endpoint is off in v1');

console.log('Share');
const [kariRow] = await sql`select player_code from players where id = ${j1.data.playerId}`;
r = await call(`/r/${sessionId}/${kariRow.player_code}`); h = strip(r.data);
ok(h.includes('og:title') && h.includes('Kari won at Oche Oslo'), 'public result page has a link preview: "Kari won at Oche Oslo"');
r = await call(`/r/${sessionId}/${kariRow.player_code}/opengraph-image`); ok(r.status === 200 && r.data.byteLength > 5000, 'result share image renders');
r = await call('/api/events', { method: 'POST', body: { name: 'result_shared', sessionId }, j: kari }); ok(r.status === 200, 'share is recorded');
r = await call('/api/events', { method: 'POST', body: { name: 'profile_saved' }, j: kari }); ok(r.status === 422, "browser can't fake other events");

console.log('Switched-off features');
for (const [path, method] of [['/i/abc', 'GET'], ['/api/invites', 'POST'], ['/pay/abc', 'GET'], ['/api/orders', 'POST'], ['/api/tabs/abc/split', 'POST']]) {
  r = await call(path, { method, body: method === 'POST' ? {} : undefined, j: kari }); ok(r.status === 404, `${method} ${path} is off (404)`);
}

console.log('Guest profile + edit name (Ola stays a guest)');
r = await call('/me', { j: ola }); h = strip(r.data);
ok(h.includes('Save your stats') && h.includes('Edit') && !h.includes('Log out'), 'guest profile: save prompt, edit name, no log out (would lose the profile)');
r = await call('/api/me/name', { method: 'POST', body: { displayName: '  Big   Ola ' }, j: ola }); ok(r.status === 200 && r.data.displayName === 'Big Ola', 'player renames himself (cleaned up)');
r = await call('/api/me/name', { method: 'POST', body: { displayName: '   ' }, j: ola }); ok(r.status === 422, 'empty name rejected');
r = await call('/api/me/name', { method: 'POST', body: { displayName: 'Hacker' } }); ok(r.status === 401, 'rename needs a profile');
r = await call('/me', { j: ola }); ok(strip(r.data).includes('Big Ola'), 'new name shows on the profile');

console.log('Save profile by email with consent');
r = await call('/login'); ok(r.status === 200 && strip(r.data).includes('Your email'), 'login page asks for email');
r = await call('/api/auth/otp/request', { method: 'POST', body: { destination: '98765432' }, j: kari }); ok(r.status === 422 && r.data.error === 'use_email', 'phone numbers are refused until SMS login is on');
await call('/api/auth/otp/request', { method: 'POST', body: { destination: 'Kari@Example.com' }, j: kari });
await new Promise((s) => setTimeout(s, 300));
const code = [...readFileSync(LOG, 'utf8').matchAll(/kari@example\.com: Your FlyBY code\nYour FlyBY code is (\d{6})/g)].pop()[1];
r = await call('/api/auth/otp/verify', { method: 'POST', body: { destination: 'kari@example.com', code, marketingOptIn: true }, j: kari });
ok(r.status === 200 && r.data.playerId === j1.data.playerId, 'Kari saves her profile (same player, stats kept)');
const [kp] = await sql`select is_guest, marketing_opt_in from players where id = ${j1.data.playerId}`;
ok(kp.is_guest === false && kp.marketing_opt_in === true, 'stored as verified with marketing consent');
const laptop = { c: '' };
await call('/api/auth/otp/request', { method: 'POST', body: { destination: 'kari@example.com' }, j: laptop });
await new Promise((s) => setTimeout(s, 300));
const code2 = [...readFileSync(LOG, 'utf8').matchAll(/kari@example\.com: Your FlyBY code\nYour FlyBY code is (\d{6})/g)].pop()[1];
r = await call('/api/auth/otp/verify', { method: 'POST', body: { destination: 'kari@example.com', code: code2 }, j: laptop });
r = await call('/me', { j: laptop }); ok(strip(r.data).includes('64.3'), 'Kari logs in on another device and sees her stats');

console.log('My stats');
r = await call('/me', { j: kari }); h = strip(r.data);
ok(h.includes('64.3') && h.includes('100%') && h.includes('Game history') && h.includes('Oche Oslo'), 'My stats shows average, win rate and history');
ok(!h.includes('Guest player') && h.includes('Log out'), 'no longer shown as guest; can log out');
r = await call('/me'); ok(r.status === 307 || r.status === 308, 'My stats requires a profile (redirects visitors)');

console.log('Leaderboard + venue screen');
const [{ venue_id: venueId }] = await sql`select venue_id from machines where id = ${MACHINE}`;
r = await call(`/leaderboard/${venueId}`, { j: kari }); h = strip(r.data);
ok(h.includes('You’re #1') && h.includes('120'), 'weekly venue leaderboard: Kari is #1 with 120 points');
r = await call(`/leaderboard/${venueId}?period=monthly`); h = strip(r.data); ok(h.includes('Kari') && h.includes('>Big<'), 'monthly view works for visitors and shows the new name');
r = await call(`/venue/${venueId}/screen`); h = strip(r.data);
ok(h.includes('OCHE OSLO · THIS WEEK') && h.includes('Kari') && h.includes('Get on the board'), 'venue TV screen shows the weekly board');

console.log('Pilot dashboard + collected data');
r = await call('/admin'); ok(r.status === 404, 'dashboard hidden without token');
r = await call('/admin?token=wrong-token-wrong-token'); ok(r.status === 404, 'wrong token rejected');
r = await call('/admin?token=' + encodeURIComponent(ADMIN)); h = strip(r.data);
ok(r.status === 200 && h.includes('Pilot dashboard') && h.includes('Adoption funnel'), 'dashboard opens with the token');
const names = (await sql`select name, count(*)::int n from events group by name`).reduce((m, e) => ({ ...m, [e.name]: e.n }), {});
ok(!names.replay_opened, 'no replay events in v1');
for (const n of ['qr_join', 'game_finished', 'result_viewed', 'result_shared', 'profile_saved', 'stats_viewed', 'leaderboard_viewed'])
  ok(names[n] > 0, `event recorded: ${n} (${names[n] ?? 0})`);

console.log(`\n${pass} passed, ${failc} failed`); await sql.end(); process.exit(failc ? 1 : 0);
