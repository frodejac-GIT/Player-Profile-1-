import { z } from "zod";
import { currentPlayerId } from "@/lib/auth";
import { handler, json, fail, parseBody } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { renamePlayer } from "@/server/players";

/** The player on this phone changes their scoreboard name. */
export const POST = handler(async (req: Request) => {
  if (!rateLimit(`rename:${clientIp(req)}`, 10, 60_000)) return fail(429, "too_many_requests");
  const id = await currentPlayerId();
  if (!id) return fail(401, "not_logged_in");
  const { displayName } = await parseBody(req, z.object({ displayName: z.string().max(60) }));
  const p = await renamePlayer(id, displayName);
  return json({ displayName: p.displayName });
});
