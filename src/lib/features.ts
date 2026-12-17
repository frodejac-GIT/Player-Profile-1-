/**
 * Feature switches for staged roll-out. Turn a feature on with an env var once it exists for real.
 * Everything except accounts is OFF in the lean v1 so the pilot can start without waiting for providers:
 * - replays:  video replays from the FlyBY camera (needs camera capture + storage).
 * - accounts: ON by default. "Save your stats", login with a code and the Global Player ID, so players can register on the
 *             web page and see their stats from any browser. Set FEATURE_ACCOUNTS=false to fall back to one-phone guest profiles.
 * - smsLogin: codes by SMS (needs an SMS provider + sender approval). While off, players log in with their email.
 * - invites:  invites, RSVP and reservations (needs the venue booking integration).
 * - payments: food orders, table tabs, bill split and Vipps (needs Vipps merchant agreement + POS).
 */
const on = (name: string) => process.env[name] === "true";

export const features = {
  get replays() { return on("FEATURE_REPLAYS"); },
  get accounts() { return process.env.FEATURE_ACCOUNTS !== "false"; },
  get smsLogin() { return on("FEATURE_SMS_LOGIN"); },
  get invites() { return on("FEATURE_INVITES"); },
  get payments() { return on("FEATURE_PAYMENTS"); },
};

/** URL prefixes that belong to each switchable feature. Used by `src/proxy.ts` to return 404 while a feature is off. */
export const featurePaths: Record<Exclude<keyof typeof features, "replays" | "smsLogin">, string[]> = {
  accounts: ["/login", "/api/auth/otp"],
  invites: ["/i/", "/api/invites"],
  payments: ["/pay/", "/api/pay", "/api/orders", "/api/tabs", "/api/webhooks/vipps"],
};

/** True when `pathname` belongs to a feature that is switched off. */
export function isDisabledPath(pathname: string): boolean {
  const under = (prefix: string) => { const base = prefix.replace(/\/$/, ""); return pathname === base || pathname.startsWith(`${base}/`); };
  return (Object.keys(featurePaths) as (keyof typeof featurePaths)[]).some((f) => !features[f] && featurePaths[f].some(under));
}
