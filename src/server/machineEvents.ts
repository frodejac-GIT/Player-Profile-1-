import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db/client";
import type { MachineEvent } from "@/integrations/machine";
import { track } from "./analytics";
import { pointsFor } from "@/domain/points";
import { features } from "@/lib/features";

const { gameSessions, sessionPlayers, results, replays, players } = schema;
const REPLAY_RETENTION_DAYS = 90;


export async function handleMachineEvent(e: MachineEvent) {
  const seatMap = async () => new Map((await db().select().from(sessionPlayers).where(eq(sessionPlayers.sessionId, e.sessionId))).map((r) => [r.seat, r.playerId]));

  switch (e.type) {
    case "game.started":
      await db().update(gameSessions).set({ status: "playing", game: e.game, startedAt: new Date(e.at) }).where(eq(gameSessions.id, e.sessionId));
      return { ok: true };

    case "game.finished": {
      const seats = await seatMap();
      await db().transaction(async (tx) => {
        await tx.update(gameSessions).set({ status: "finished", endedAt: new Date(e.at) }).where(eq(gameSessions.id, e.sessionId));
        for (const r of e.results) {
          const playerId = seats.get(r.seat);
          if (!playerId) continue; // seat played without a profile
          const pts = pointsFor(r.rank, r.count180);
          const inserted = await tx.insert(results).values({ sessionId: e.sessionId, playerId, rank: r.rank, average: r.average.toFixed(2), darts: r.darts, count180: r.count180, highestCheckout: r.highestCheckout, points: pts, stats: r.stats })
            .onConflictDoNothing().returning({ playerId: results.playerId }); // events can be retried by the machine
          if (!inserted.length) continue; // already processed – don't award points twice
          await tx.update(players).set({ points: sql`${players.points} + ${pts}`, xp: sql`${players.xp} + ${pts}` }).where(eq(players.id, playerId));
        }
      });
      const venueId = await venueOf(e.sessionId);
      await track("game_finished", { sessionId: e.sessionId, venueId, props: { players: e.results.length, profiles: [...seats.keys()].length } });
      return { ok: true };
    }

    case "replay.ready": {
      if (!features.replays) return { ok: true, skipped: "replays_disabled" };
      const playerId = (await seatMap()).get(e.seat);
      if (!playerId) return { ok: true, skipped: "no_player_on_seat" };
      const exists = await db().query.replays.findFirst({ where: and(eq(replays.sessionId, e.sessionId), eq(replays.storageKey, e.storageKey)) });
      if (!exists) await db().insert(replays).values({ sessionId: e.sessionId, playerId, storageKey: e.storageKey, durationSeconds: e.durationSeconds, highlight: e.highlight, expiresAt: new Date(Date.now() + REPLAY_RETENTION_DAYS * 86_400_000) });
      return { ok: true };
    }
  }
}

async function venueOf(sessionId: string): Promise<string | null> {
  const rows = await db().select({ venueId: schema.machines.venueId }).from(gameSessions)
    .innerJoin(schema.machines, eq(schema.machines.id, gameSessions.machineId)).where(eq(gameSessions.id, sessionId)).limit(1);
  return rows[0]?.venueId ?? null;
}
