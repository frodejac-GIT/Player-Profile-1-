import { z } from "zod";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { OTP_MAX_ATTEMPTS, currentPlayerId, normalizeDestination, otpMatches, setSession } from "@/lib/auth";
import { handler, json, fail, parseBody } from "@/lib/http";
import { createPlayer, findPlayerByDestination, getPlayer, verifyGuest } from "@/server/players";
import { track } from "@/server/analytics";

const { otpCodes } = schema;

export const POST = handler(async (req: Request) => {
  const body = await parseBody(req, z.object({ destination: z.string(), code: z.string().regex(/^\d{6}$/), displayName: z.string().max(20).optional(), marketingOptIn: z.boolean().optional() }));
  const d = normalizeDestination(body.destination);
  if (!d) return fail(422, "invalid_destination");
  const otp = await db().query.otpCodes.findFirst({
    where: and(eq(otpCodes.destination, d.value), isNull(otpCodes.consumedAt), gt(otpCodes.expiresAt, new Date())),
    orderBy: desc(otpCodes.createdAt),
  });
  if (!otp || otp.attempts >= OTP_MAX_ATTEMPTS) return fail(401, "code_expired");
  if (!otpMatches(otp.codeHash, d.value, body.code)) {
    await db().update(otpCodes).set({ attempts: sql`${otpCodes.attempts} + 1` }).where(eq(otpCodes.id, otp.id));
    return fail(401, "wrong_code");
  }
  await db().update(otpCodes).set({ consumedAt: new Date() }).where(eq(otpCodes.id, otp.id));

  // Existing profile → log in. Guest on this phone → upgrade to a full profile. Otherwise create one.
  let player = await findPlayerByDestination(d.kind, d.value);
  const isNew = !player;
  if (!player) {
    const guestId = await currentPlayerId();
    const guest = guestId ? await getPlayer(guestId) : null;
    player = guest?.isGuest ? await verifyGuest(guest.id, d.kind, d.value)
      : await createPlayer({ displayName: body.displayName || "Player", isGuest: false, [d.kind]: d.value });
  }
  if (body.marketingOptIn !== undefined || body.displayName) {
    const [u] = await db().update(schema.players).set({
      ...(body.marketingOptIn !== undefined ? { marketingOptIn: body.marketingOptIn } : {}),
      ...(body.displayName ? { displayName: body.displayName.trim() } : {}),
    }).where(eq(schema.players.id, player!.id)).returning();
    player = u ?? player;
  }
  if (isNew) await track("profile_saved", { playerId: player!.id, props: { via: d.kind, marketing: Boolean(body.marketingOptIn) } });
  await setSession(player!.id);
  return json({ playerId: player!.id, playerCode: player!.playerCode });
});
