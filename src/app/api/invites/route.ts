import { z } from "zod";
import { currentPlayerId } from "@/lib/auth";
import { handler, json, fail, parseBody } from "@/lib/http";
import { createInvite } from "@/server/invites";

const body = z.object({
  bookingId: z.string().uuid(),
  theme: z.string().min(1).max(40),
  mode: z.enum(["open", "closed"]),
  spots: z.number().int().min(2).max(30),
  pay: z.enum(["host", "split"]),
  confirm: z.enum(["now", "reserve"]),
  minPlayers: z.number().int().min(1).max(30),
  deadlineAt: z.coerce.date(),
  message: z.string().max(200).optional(),
  invitedPlayerIds: z.array(z.string().uuid()).max(30).optional(),
});

export const POST = handler(async (req: Request) => {
  const me = await currentPlayerId();
  if (!me) return fail(401, "login_required");
  const input = await parseBody(req, body);
  if (input.mode === "closed" && !input.invitedPlayerIds?.length) return fail(422, "pick_at_least_one_friend");
  return json(await createInvite(me, input), 201);
});
