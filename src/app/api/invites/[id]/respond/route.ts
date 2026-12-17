import { z } from "zod";
import { currentPlayerId } from "@/lib/auth";
import { handler, json, fail, parseBody } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { respond } from "@/server/invites";

/** Anyone with the link can answer (no app needed); logged-in players answer with their profile. */
export const POST = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  if (!rateLimit(`rsvp:${clientIp(req)}`, 20, 60_000)) return fail(429, "too_many_requests");
  const { id } = await params;
  const b = await parseBody(req, z.object({ response: z.enum(["going", "maybe", "no"]), guestName: z.string().max(30).optional() }));
  return json(await respond(id, { playerId: await currentPlayerId(), guestName: b.guestName }, b.response));
});
