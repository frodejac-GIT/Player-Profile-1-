import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { periodStart, rank, type Period } from "@/domain/leaderboard";
import { features } from "@/lib/features";

const { results, gameSessions, machines, venues, players, replays, events } = schema;

/** Totals, trend and history for "My stats". */
export async function playerOverview(playerId: string) {
  const [totals] = await db().select({
    games: sql<number>`count(*)::int`,
    wins: sql<number>`count(*) filter (where ${results.rank} = 1)::int`,
    avg: sql<string | null>`round(avg(${results.average}), 1)::text`,
    bestAvg: sql<string | null>`max(${results.average})::text`,
    bestCheckout: sql<number>`coalesce(max(${results.highestCheckout}), 0)::int`,
    count180: sql<number>`coalesce(sum(${results.count180}), 0)::int`,
    venues: sql<number>`count(distinct ${machines.venueId})::int`,
  }).from(results).innerJoin(gameSessions, eq(gameSessions.id, results.sessionId)).innerJoin(machines, eq(machines.id, gameSessions.machineId))
    .where(eq(results.playerId, playerId));

  const history = await db().select({
    sessionId: results.sessionId, rank: results.rank, average: results.average, count180: results.count180,
    highestCheckout: results.highestCheckout, points: results.points, game: gameSessions.game, endedAt: gameSessions.endedAt,
    venue: venues.name, venueId: venues.id, lane: machines.lane,
    players: sql<number>`(select count(*)::int from ${results} r2 where r2.session_id = ${results.sessionId})`,
  }).from(results).innerJoin(gameSessions, eq(gameSessions.id, results.sessionId)).innerJoin(machines, eq(machines.id, gameSessions.machineId))
    .innerJoin(venues, eq(venues.id, machines.venueId)).where(eq(results.playerId, playerId)).orderBy(desc(gameSessions.endedAt)).limit(20);

  const t = totals ?? { games: 0, wins: 0, avg: null, bestAvg: null, bestCheckout: 0, count180: 0, venues: 0 };
  return { ...t, winRate: t.games ? Math.round((t.wins / t.games) * 100) : 0, history, trend: history.slice(0, 12).reverse().map((h) => Number(h.average)) };
}

/** Everything the after-game screen needs: ranking for the whole game + this player's replays. */
export async function gameResult(sessionId: string, playerId: string | null) {
  const info = await db().select({ game: gameSessions.game, status: gameSessions.status, endedAt: gameSessions.endedAt, venue: venues.name, venueId: venues.id, lane: machines.lane })
    .from(gameSessions).innerJoin(machines, eq(machines.id, gameSessions.machineId)).innerJoin(venues, eq(venues.id, machines.venueId))
    .where(eq(gameSessions.id, sessionId)).limit(1);
  if (!info[0]) return null;
  const ranking = await db().select({ playerId: results.playerId, name: players.displayName, code: players.playerCode, isGuest: players.isGuest, rank: results.rank, average: results.average, count180: results.count180, highestCheckout: results.highestCheckout, points: results.points })
    .from(results).innerJoin(players, eq(players.id, results.playerId)).where(eq(results.sessionId, sessionId)).orderBy(results.rank);
  const clips = playerId && features.replays ? await db().select({ id: replays.id, highlight: replays.highlight, durationSeconds: replays.durationSeconds })
    .from(replays).where(and(eq(replays.sessionId, sessionId), eq(replays.playerId, playerId))) : [];
  return { ...info[0], ranking, me: ranking.find((r) => r.playerId === playerId) ?? null, clips };
}

/** Weekly / monthly / all-time points table for one venue. */
export async function venueLeaderboard(venueId: string, period: Period, limit = 20) {
  const venue = await db().query.venues.findFirst({ where: eq(venues.id, venueId) });
  if (!venue) return null;
  const since = periodStart(period, new Date(), venue.timezone);
  const rows = await db().select({
    playerId: results.playerId, name: players.displayName, isGuest: players.isGuest,
    score: sql<number>`sum(${results.points})::int`, games: sql<number>`count(*)::int`, bestAvg: sql<string>`max(${results.average})::text`,
  }).from(results).innerJoin(gameSessions, eq(gameSessions.id, results.sessionId)).innerJoin(machines, eq(machines.id, gameSessions.machineId))
    .innerJoin(players, eq(players.id, results.playerId))
    .where(and(eq(machines.venueId, venueId), since ? gte(gameSessions.endedAt, since) : undefined))
    .groupBy(results.playerId, players.displayName, players.isGuest);
  const byId = new Map(rows.map((r) => [r.playerId, r]));
  const ranked = rank(rows.map((r) => ({ playerId: r.playerId, score: r.score }))).slice(0, limit).map((e) => ({ ...byId.get(e.playerId)!, rank: e.rank }));
  return { venue, period, since, entries: ranked };
}

/** Pilot dashboard: the adoption funnel and repeat visits. */
export async function pilotFunnel(days = 30) {
  const since = new Date(Date.now() - days * 86_400_000);
  const count = async (name: string) => (await db().select({ n: sql<number>`count(*)::int`, players: sql<number>`count(distinct ${events.playerId})::int` })
    .from(events).where(and(eq(events.name, name), gte(events.createdAt, since))))[0]!;
  const [games, joins, viewed, replaysOpened, shared, saved] = await Promise.all([
    count("game_finished"), count("qr_join"), count("result_viewed"), count("replay_opened"), count("result_shared"), count("profile_saved")] as const);
  const [repeat] = await db().select({
    players: sql<number>`count(*)::int`,
    returning: sql<number>`count(*) filter (where days > 1)::int`,
  }).from(sql`(select ${results.playerId} as pid, count(distinct date(${gameSessions.endedAt})) as days from ${results}
      join ${gameSessions} on ${gameSessions.id} = ${results.sessionId} where ${gameSessions.endedAt} >= ${since.toISOString()}::timestamptz group by ${results.playerId}) t`);
  const [profiles] = await db().select({ total: sql<number>`count(*)::int`, saved: sql<number>`count(*) filter (where not ${players.isGuest})::int`, marketing: sql<number>`count(*) filter (where ${players.marketingOptIn})::int` })
    .from(players).where(sql`${players.deletedAt} is null`);
  const byHour = await db().select({ hour: sql<number>`extract(hour from ${gameSessions.endedAt} at time zone 'Europe/Oslo')::int`, games: sql<number>`count(*)::int` })
    .from(gameSessions).where(and(eq(gameSessions.status, "finished"), gte(gameSessions.endedAt, since))).groupBy(sql`1`).orderBy(sql`1`);
  return { days, games, joins, viewed, replaysOpened, shared, saved, repeat: repeat ?? { players: 0, returning: 0 }, profiles: profiles!, byHour };
}
