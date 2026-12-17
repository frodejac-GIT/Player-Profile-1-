import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { fail, handler } from "@/lib/http";
import { markChipInPaid } from "@/server/bills";

/**
 * Pay a chip-in from the SMS/email link.
 * Dev/mock: marks it paid and returns to the page. Production: TODO – start a Vipps ePayment
 * with userFlow WEB_REDIRECT (or a card payment) and mark paid from the webhook, never here.
 */
export const POST = handler(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (env().PAYMENTS_PROVIDER !== "mock" || process.env.NODE_ENV === "production") return fail(501, "payment_redirect_not_implemented");
  await markChipInPaid(id);
  return NextResponse.redirect(new URL(`/pay/${id}`, env().APP_URL), 303);
});
