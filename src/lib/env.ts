import { z } from "zod";

const schema = z.object({
  APP_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1),
  SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 characters"),
  MACHINE_SIGNING_SECRET: z.string().min(12),
  PAYMENTS_PROVIDER: z.enum(["mock", "vipps"]).default("mock"),
  SMS_PROVIDER: z.enum(["mock"]).default("mock"),
  EMAIL_PROVIDER: z.enum(["mock", "resend"]).default("mock"),
  RESEND_API_KEY: z.string().optional(), // https://resend.com – free tier is enough for the pilot
  EMAIL_FROM: z.string().default("FlyBY <onboarding@resend.dev>"), // use an address on your own verified domain in production
  STORAGE_PROVIDER: z.enum(["mock"]).default("mock"),
  ADMIN_TOKEN: z.string().min(16).optional(), // pilot dashboard at /admin?token=…
  VIPPS_BASE_URL: z.string().url().default("https://apitest.vipps.no"),
  VIPPS_CLIENT_ID: z.string().optional(),
  VIPPS_CLIENT_SECRET: z.string().optional(),
  VIPPS_SUBSCRIPTION_KEY: z.string().optional(),
  VIPPS_MERCHANT_SERIAL_NUMBER: z.string().optional(),
});

export type Env = z.infer<typeof schema>;
let cached: Env | null = null;

/** Validated environment. Read lazily so `next build` works without secrets. */
export function env(): Env {
  if (!cached) cached = schema.parse(process.env);
  return cached;
}
