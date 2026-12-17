import { db, schema } from "@/db/client";

export type EventName =
  | "qr_join" | "game_finished" | "result_viewed" | "replay_opened" | "result_shared"
  | "profile_saved" | "leaderboard_viewed" | "stats_viewed";

/** Record a product event. Never throws – analytics must not break the player's flow. */
export async function track(name: EventName, e: { playerId?: string | null; venueId?: string | null; sessionId?: string | null; props?: Record<string, string | number | boolean> } = {}) {
  try {
    await db().insert(schema.events).values({ name, playerId: e.playerId ?? null, venueId: e.venueId ?? null, sessionId: e.sessionId ?? null, props: e.props ?? {} });
  } catch (err) {
    console.error("track failed", name, err);
  }
}
