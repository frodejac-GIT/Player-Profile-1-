import { z } from "zod";
import { db, schema } from "@/db/client";
import { OTP_TTL_MS, hashOtp, newOtpCode, normalizeDestination } from "@/lib/auth";
import { handler, json, fail, parseBody } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { email, sms } from "@/integrations/messaging";
import { features } from "@/lib/features";

export const POST = handler(async (req: Request) => {
  const { destination } = await parseBody(req, z.object({ destination: z.string().min(3).max(120) }));
  const d = normalizeDestination(destination);
  if (!d) return fail(422, "invalid_destination");
  if (d.kind === "phone" && !features.smsLogin) return fail(422, "use_email");
  if (!rateLimit(`otp:${clientIp(req)}`, 10, 15 * 60_000) || !rateLimit(`otp:${d.value}`, 3, 10 * 60_000)) return fail(429, "too_many_requests");
  const code = newOtpCode();
  await db().insert(schema.otpCodes).values({ destination: d.value, codeHash: hashOtp(d.value, code), expiresAt: new Date(Date.now() + OTP_TTL_MS) });
  const text = `Your FlyBY code is ${code}. It expires in 10 minutes.`;
  if (d.kind === "phone") await sms().send(d.value, text); else await email().send(d.value, "Your FlyBY code", text);
  return json({ sent: true, kind: d.kind });
});
