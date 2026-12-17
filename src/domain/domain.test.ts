import { describe, it, expect } from "vitest";
import { generatePlayerCode, isValidPlayerCode, normalizePlayerCode } from "./playerCode";
import { allocate, formatNok } from "./money";
import { splitEven, splitByItem, chipInAmounts, tabTotal, canUseTableTab, type TabItem } from "./billSplit";
import { pickChannel, chipInMessage, ordinal } from "./chipIn";
import { inviteState, canJoin, goingCount, shouldChargeNow, type InviteRules, type Rsvp } from "./invite";
import { rank, periodStart } from "./leaderboard";
import { pointsFor } from "./points";
import { cleanDisplayName } from "./displayName";
import { createJoinToken, verifyJoinToken, signMachineEvent, verifyMachineEvent } from "./sessionToken";

describe("Global Player ID", () => {
  it("generates valid codes in the FLY-XXXX-XXXX format", () => {
    for (let i = 0; i < 200; i++) {
      const c = generatePlayerCode();
      expect(c).toMatch(/^FLY-[2-9A-Z]{4}-[2-9A-Z]{4}$/);
      expect(isValidPlayerCode(c)).toBe(true);
    }
  });
  it("catches a mistyped character and accepts sloppy input", () => {
    const c = generatePlayerCode(() => 3);
    const typo = c.slice(0, -2) + (c.at(-2) === "A" ? "B" : "A") + c.at(-1);
    expect(isValidPlayerCode(typo)).toBe(false);
    expect(isValidPlayerCode(c.toLowerCase().replace(/-/g, ""))).toBe(true);
    expect(normalizePlayerCode(" fly 7q4k2n9p ")).toBe("FLY-7Q4K-2N9P");
  });
});

describe("money", () => {
  it("allocates every øre", () => {
    expect(allocate(1000, 3)).toEqual([334, 333, 333]);
    expect(allocate(163100, 4).reduce((a, b) => a + b)).toBe(163100);
    expect(() => allocate(10, 0)).toThrow();
  });
  it("formats NOK", () => {
    expect(formatNok(40800)).toBe("NOK 408");
    expect(formatNok(163100)).toBe("NOK 1 631");
    expect(formatNok(4950)).toBe("NOK 49.50");
  });
});

const items: TabItem[] = [
  { id: "beer", name: "Pilsner", unitPriceOre: 9800, quantity: 6 },
  { id: "nachos", name: "Nachos", unitPriceOre: 13900, quantity: 2 },
  { id: "spritz", name: "Spritz", unitPriceOre: 8900, quantity: 1 },
];
const people = ["host", "lisa", "shako", "marius"];

describe("bill split", () => {
  it("only the booker can use the table tab", () => {
    expect(canUseTableTab("host", { hostPlayerId: "host" })).toBe(true);
    expect(canUseTableTab("lisa", { hostPlayerId: "host" })).toBe(false);
  });
  it("splits evenly and exactly", () => {
    const s = splitEven(items, people);
    expect(Object.values(s).reduce((a, b) => a + b)).toBe(tabTotal(items));
  });
  it("splits by item: only sharers pay for an item", () => {
    const s = splitByItem(items, people, { spritz: ["lisa"], beer: ["host", "shako", "marius"] });
    expect(Object.values(s).reduce((a, b) => a + b)).toBe(tabTotal(items));
    expect(s.lisa).toBe(8900 + 27800 / 4);
    expect(s.marius).toBe(58800 / 3 + 27800 / 4);
  });
  it("chip-ins exclude the host and skipped people", () => {
    const c = chipInAmounts(splitEven(items, people), "host", ["marius"]);
    expect(Object.keys(c)).toEqual(["lisa", "shako"]);
  });
});

describe("chip-in requests", () => {
  it("prefers Vipps, then SMS, then email", () => {
    expect(pickChannel("vipps", { phone: "+4791234567", hasVipps: true })).toBe("vipps");
    expect(pickChannel("vipps", { phone: "+4791234567", hasVipps: false, email: "a@b.no" })).toBe("sms");
    expect(pickChannel("vipps", { email: "a@b.no" })).toBe("email");
    expect(pickChannel("sms", { phone: "+4791234567", hasVipps: true })).toBe("sms");
    expect(pickChannel("vipps", {})).toBeNull();
  });
  it("writes messages with the player's result", () => {
    const g = { firstName: "Lisa", venue: "Oche Oslo", rank: 2, average: "58.0", highlight: "nailed a 121 checkout" };
    expect(chipInMessage("friendly", g, 40800)).toContain("2nd with a 58.0 average");
    expect(chipInMessage("cheeky", g, 40800)).toContain("silver medal");
    expect(ordinal(11)).toBe("11th"); expect(ordinal(22)).toBe("22nd");
  });
});

describe("invites", () => {
  const base: InviteRules = { mode: "open", spots: 4, pay: "split", confirm: "reserve", minPlayers: 3, deadlineAt: new Date("2030-01-01") };
  const r = (who: string, response: Rsvp["response"]): Rsvp => ({ who, response });
  it("confirms automatically when the minimum joins", () => {
    expect(inviteState(base, [r("host", "going"), r("a", "going")])).toBe("reserved");
    expect(inviteState(base, [r("host", "going"), r("a", "going"), r("b", "going")])).toBe("confirmed");
  });
  it("releases the reservation after the deadline", () => {
    expect(inviteState(base, [r("host", "going")], new Date("2030-02-01"))).toBe("released");
  });
  it("latest answer wins and spots are respected", () => {
    const all = [r("host", "going"), r("a", "going"), r("a", "no"), r("b", "going"), r("c", "going"), r("d", "going")];
    expect(goingCount(all)).toBe(4);
    expect(canJoin(base, all, "e")).toEqual({ ok: false, reason: "full" });
    expect(canJoin(base, all, "b")).toEqual({ ok: true });
  });
  it("closed invites only accept invited players", () => {
    const closed = { ...base, mode: "closed" as const, invitedPlayerIds: ["lisa"] };
    expect(canJoin(closed, [], "lisa").ok).toBe(true);
    expect(canJoin(closed, [], "stranger")).toEqual({ ok: false, reason: "not_invited" });
  });
  it("guests are charged only when confirmed", () => {
    expect(shouldChargeNow(base, "reserved")).toBe(false);
    expect(shouldChargeNow(base, "confirmed")).toBe(true);
    expect(shouldChargeNow({ ...base, pay: "host" }, "confirmed")).toBe(false);
  });
});

describe("points", () => {
  it("50 per game, +50 for a win, +20 per 180", () => {
    expect(pointsFor(1, 1)).toBe(120);
    expect(pointsFor(3, 0)).toBe(50);
    expect(pointsFor(2, 2)).toBe(90);
  });
});

describe("leaderboards", () => {
  it("ranks with ties", () => {
    const out = rank([{ playerId: "a", score: 10 }, { playerId: "b", score: 30 }, { playerId: "c", score: 10 }, { playerId: "d", score: 5 }]);
    expect(out.map((e) => [e.playerId, e.rank])).toEqual([["b", 1], ["a", 2], ["c", 2], ["d", 4]]);
  });
  it("weekly period starts Monday 00:00 Oslo time", () => {
    const start = periodStart("weekly", new Date("2026-12-16T10:00:00Z"));
    expect(start?.toISOString()).toBe("2026-12-13T23:00:00.000Z");
    expect(periodStart("monthly", new Date("2026-07-15T10:00:00Z"))?.toISOString()).toBe("2026-06-30T22:00:00.000Z");
    expect(periodStart("all-time", new Date())).toBeNull();
  });
});

describe("QR join tokens and machine signatures", () => {
  const secret = "test-secret-test-secret-test-secret!";
  it("round-trips a join token and rejects tampering", async () => {
    const t = await createJoinToken("sess-1", secret);
    expect(await verifyJoinToken(t, secret)).toEqual({ sessionId: "sess-1" });
    expect(await verifyJoinToken(t + "x", secret)).toBeNull();
    expect(await verifyJoinToken(t, "other-secret-other-secret-other!!")).toBeNull();
  });
  it("verifies machine events and rejects replays and edits", () => {
    const body = JSON.stringify({ type: "game.finished" });
    const sig = signMachineEvent(body, secret);
    expect(verifyMachineEvent(body, sig, secret)).toBe(true);
    expect(verifyMachineEvent(body + " ", sig, secret)).toBe(false);
    expect(verifyMachineEvent(body, sig, secret, Date.now() + 10 * 60_000)).toBe(false);
    expect(verifyMachineEvent(body, null, secret)).toBe(false);
  });
});

describe("display names", () => {
  it("trims, collapses spaces and caps at 20 characters", () => {
    expect(cleanDisplayName("  Mia   Hansen ")).toBe("Mia Hansen");
    expect(cleanDisplayName("A".repeat(30))).toBe("A".repeat(20));
    expect(cleanDisplayName("Kari\u0007")).toBe("Kari");
  });
  it("rejects empty names", () => {
    expect(cleanDisplayName("   ")).toBeNull();
    expect(cleanDisplayName(undefined)).toBeNull();
  });
});
