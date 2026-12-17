import { z } from "zod";
import { currentPlayerId } from "@/lib/auth";
import { handler, json, fail, parseBody } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { track } from "@/server/analytics";

// Events the browser may report itself (everything else is tracked on the server).
const body = z.object({ name: z.enum(["result_shared"]), sessionId: z.string().uuid().optional() });

export const POST = handler(async (req: Request) => {
  if (!rateLimit(`ev:${clientIp(req)}`, 30, 60_000)) return fail(429, "too_many_requests");
  const b = await parseBody(req, body);
  await track(b.name, { playerId: await currentPlayerId(), sessionId: b.sessionId ?? null });
  return json({ ok: true });
});
