import { z } from "zod";
import { currentPlayerId } from "@/lib/auth";
import { handler, json, fail, parseBody } from "@/lib/http";
import { addItems, tabFor } from "@/server/bills";

/** Order food/drinks. kind "table" is only allowed for the player who booked the session. */
export const POST = handler(async (req: Request) => {
  const me = await currentPlayerId();
  if (!me) return fail(401, "login_required");
  const b = await parseBody(req, z.object({
    bookingId: z.string().uuid(),
    kind: z.enum(["table", "personal"]),
    items: z.array(z.object({ sku: z.string(), name: z.string(), unitPriceOre: z.number().int().positive(), quantity: z.number().int().min(1).max(50) })).min(1),
  }));
  const tab = await tabFor(b.bookingId, me, b.kind);
  await addItems(tab.id, me, b.items);
  return json({ tabId: tab.id }, 201);
});
