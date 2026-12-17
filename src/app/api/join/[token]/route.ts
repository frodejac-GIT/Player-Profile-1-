import { z } from "zod";
import { currentPlayerId, setSession } from "@/lib/auth";
import { handler, json, fail, parseBody } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { joinSession } from "@/server/sessions";

/** Phone → platform after scanning the QR on the machine. Works for guests without an account. */
export const POST = handler(async (req: Request, { params }: { params: Promise<{ token: string }> }) => {
  if (!rateLimit(`join:${clientIp(req)}`, 20, 60_000)) return fail(429, "too_many_requests");
  const { token } = await params;
  const { guestName } = await parseBody(req, z.object({ guestName: z.string().max(20).optional() }));
  const res = await joinSession(token, { playerId: await currentPlayerId(), guestName });
  await setSession(res.playerId); // guests keep their profile on this phone
  return json(res);
});
