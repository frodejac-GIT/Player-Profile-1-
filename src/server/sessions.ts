import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { createJoinToken, verifyJoinToken } from "@/domain/sessionToken";
import { env } from "@/lib/env";
import { HttpError } from "@/lib/http";
import { createPlayer, getPlayer } from "./players";
import { track } from "./analytics";
import { cleanDisplayName } from "@/domain/displayName";

const { gameSessions, sessionPlayers, machines, venues } = schema;

/** Called by the machine when a group sets up a game. Returns the URL to show as a QR code. */
export async function openSession(machineId: string, game: string, maxPlayers: number) {
  const machine = await db().query.machines.findFirst({ where: and(eq(machines.id, machineId), eq(machines.active, true)) });
  if (!machine) throw new HttpError(404, "machine_not_found");
  const [s] = await db().insert(gameSessions).values({ machineId, game, maxPlayers }).returning();
  const token = await createJoinToken(s!.id, env().SESSION_SECRET);
  return { sessionId: s!.id, joinUrl: `${env().APP_URL}/join/${token}` };
}

export async function sessionFromToken(token: string) {
  const v = await verifyJoinToken(token, env().SESSION_SECRET);
  if (!v) return null;
  const rows = await db().select({ session: gameSessions, lane: machines.lane, venue: venues.name, venueId: venues.id })
    .from(gameSessions).innerJoin(machines, eq(machines.id, gameSessions.machineId)).innerJoin(venues, eq(venues.id, machines.venueId))
    .where(eq(gameSessions.id, v.sessionId)).limit(1);
  const r = rows[0];
  if (!r || r.session.status === "finished" || r.session.status === "abandoned") return null;
  const seated = await db().select({ seat: sessionPlayers.seat, playerId: sessionPlayers.playerId }).from(sessionPlayers).where(eq(sessionPlayers.sessionId, r.session.id));
  return { ...r, seated };
}

/**
 * Join a session from the phone. Logged-in players join with their profile; everyone else
 * gets a guest profile created on the spot (no app, no password).
 */
export async function joinSession(token: string, who: { playerId: string | null; guestName?: string }) {
  const s = await sessionFromToken(token);
  if (!s) throw new HttpError(410, "session_expired");
  let playerId = who.playerId;
  if (playerId && !(await getPlayer(playerId))) playerId = null;
  if (!playerId) {
    const name = cleanDisplayName(who.guestName);
    if (!name) throw new HttpError(422, "name_required");
    playerId = (await createPlayer({ displayName: name, isGuest: true })).id;
  }
  const already = s.seated.find((x) => x.playerId === playerId);
  if (already) return { playerId, seat: already.seat, sessionId: s.session.id };

  const res = await db().transaction(async (tx) => {
    // Lock the session row so two phones can't take the same seat.
    await tx.execute(sql`select id from game_sessions where id = ${s.session.id} for update`);
    const taken = (await tx.select({ seat: sessionPlayers.seat }).from(sessionPlayers).where(eq(sessionPlayers.sessionId, s.session.id))).map((r) => r.seat);
    const seat = Array.from({ length: s.session.maxPlayers }, (_, i) => i + 1).find((n) => !taken.includes(n));
    if (!seat) throw new HttpError(409, "session_full");
    await tx.insert(sessionPlayers).values({ sessionId: s.session.id, seat, playerId: playerId! });
    return { playerId: playerId!, seat, sessionId: s.session.id };
  });
  await track("qr_join", { playerId: res.playerId, venueId: s.venueId, sessionId: res.sessionId, props: { guest: !who.playerId, seat: res.seat } });
  return res;
}
