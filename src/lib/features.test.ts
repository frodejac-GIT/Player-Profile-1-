import { afterEach, describe, expect, it } from "vitest";
import { isDisabledPath } from "./features";

const keys = ["FEATURE_ACCOUNTS", "FEATURE_INVITES", "FEATURE_PAYMENTS", "FEATURE_SMS_LOGIN"] as const;
afterEach(() => { for (const k of keys) delete process.env[k]; });

describe("feature switches (lean v1)", () => {
  it("hides invites and payments by default", () => {
    for (const p of ["/i/abc", "/api/invites", "/pay/x", "/api/orders", "/api/tabs/1/split", "/api/webhooks/vipps"])
      expect(isDisabledPath(p), p).toBe(true);
  });
  it("keeps the v1 player flow open", () => {
    for (const p of ["/", "/me", "/join/t", "/api/join/t", "/game/s", "/leaderboard/v", "/api/me/name", "/api/auth/logout", "/login", "/api/auth/otp/verify", "/api/machine/events", "/api/events", "/r/s/c", "/info", "/invitesx"])
      expect(isDisabledPath(p), p).toBe(false);
  });
  it("can switch login off and invites on", () => {
    process.env.FEATURE_ACCOUNTS = "false";
    process.env.FEATURE_INVITES = "true";
    expect(isDisabledPath("/login")).toBe(true);
    expect(isDisabledPath("/api/invites")).toBe(false);
  });
});
