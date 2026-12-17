import { z } from "zod";
import { currentPlayerId } from "@/lib/auth";
import { handler, json, fail, parseBody } from "@/lib/http";
import { splitAndSend } from "@/server/bills";

const body = z.object({
  people: z.array(z.string().uuid()).min(1).max(20),
  mode: z.enum(["even", "item"]),
  assignments: z.record(z.string(), z.array(z.string().uuid())).optional(),
  tone: z.enum(["friendly", "cheeky", "champion"]).default("friendly"),
  preferredChannel: z.enum(["vipps", "sms", "email"]).default("vipps"),
  skip: z.array(z.string().uuid()).optional(),
  venueName: z.string().max(80),
  results: z.record(z.string(), z.object({ rank: z.number().int(), average: z.string(), highlight: z.string().max(80) })).default({}),
});

/** Host splits the table tab and sends chip-in requests (Vipps → SMS → email). */
export const POST = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await currentPlayerId();
  if (!me) return fail(401, "login_required");
  const { id } = await params;
  return json(await splitAndSend(me, { tabId: id, ...(await parseBody(req, body)) }));
});
