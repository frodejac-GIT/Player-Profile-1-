import { handler, json, fail } from "@/lib/http";
import { markChipInPaid } from "@/server/bills";

/**
 * Vipps MobilePay webhook. TODO before production:
 *  - register the webhook and verify its HMAC signature headers (see Vipps Webhooks API docs)
 *  - capture authorised payments, and handle ABORTED/EXPIRED events
 * The payment `reference` we send is the chip-in id.
 */
export const POST = handler(async (req: Request) => {
  if (process.env.PAYMENTS_PROVIDER === "vipps" || process.env.NODE_ENV === "production") return fail(501, "webhook_signature_verification_not_implemented");
  const event = (await req.json()) as { reference?: string; name?: string };
  if (event.reference && (event.name === "AUTHORIZED" || event.name === "CAPTURED")) await markChipInPaid(event.reference);
  return json({ ok: true });
});
