import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { cleanDisplayName } from "@/domain/displayName";
import { generatePlayerCode } from "@/domain/playerCode";
import { HttpError } from "@/lib/http";

const { players } = schema;

export async function createPlayer(input: { displayName: string; email?: string; phone?: string; isGuest: boolean }) {
  // Player codes are random; retry on the (very unlikely) unique clash.
  for (let i = 0; i < 5; i++) {
    try {
      const [p] = await db().insert(players).values({ ...input, playerCode: generatePlayerCode() }).returning();
      return p!;
    } catch (e) {
      if (!String(e).includes("player_code")) throw e;
    }
  }
  throw new Error("could not allocate a player code");
}

export async function findPlayerByDestination(kind: "email" | "phone", value: string) {
  const col = kind === "email" ? players.email : players.phone;
  return db().query.players.findFirst({ where: eq(col, value) });
}

export async function getPlayer(id: string) {
  return db().query.players.findFirst({ where: eq(players.id, id) });
}

/** Turn a guest into a full profile (keeps all stats). */
export async function verifyGuest(playerId: string, kind: "email" | "phone", value: string) {
  const [p] = await db().update(players).set({ isGuest: false, [kind]: value }).where(eq(players.id, playerId)).returning();
  return p;
}

/** GDPR: erase personal data but keep anonymised game results for leaderboards' integrity. */
export async function erasePlayer(playerId: string) {
  await db().update(players).set({ displayName: "Deleted player", email: null, phone: null, marketingOptIn: false, deletedAt: new Date() }).where(eq(players.id, playerId));
}

/** A player changes their own scoreboard name. Past results follow, because they reference the player id. */
export async function renamePlayer(playerId: string, input: string) {
  const displayName = cleanDisplayName(input);
  if (!displayName) throw new HttpError(422, "name_required");
  const [p] = await db().update(players).set({ displayName }).where(eq(players.id, playerId)).returning();
  if (!p || p.deletedAt) throw new HttpError(404, "player_not_found");
  return p;
}
