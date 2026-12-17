export type InviteRules = {
  mode: "open" | "closed";
  spots: number;
  pay: "host" | "split";
  confirm: "now" | "reserve";
  minPlayers: number;
  deadlineAt: Date;
  cancelledAt?: Date | null;
  invitedPlayerIds?: string[]; // closed invites only
};
export type Rsvp = { who: string; response: "going" | "maybe" | "no" };
export type InviteState = "confirmed" | "reserved" | "released" | "cancelled";

/** Latest answer per person wins. */
export function latestResponses(all: Rsvp[]): Map<string, Rsvp["response"]> {
  const m = new Map<string, Rsvp["response"]>();
  for (const r of all) m.set(r.who, r.response);
  return m;
}

export function goingCount(all: Rsvp[]): number {
  return [...latestResponses(all).values()].filter((r) => r === "going").length;
}

export function inviteState(rules: InviteRules, all: Rsvp[], now = new Date()): InviteState {
  if (rules.cancelledAt) return "cancelled";
  if (rules.confirm === "now") return "confirmed";
  const going = goingCount(all);
  if (going >= rules.minPlayers) return "confirmed";
  return now > rules.deadlineAt ? "released" : "reserved";
}

export type JoinCheck = { ok: true } | { ok: false; reason: "full" | "not_invited" | "closed" };

/** Can `who` answer "going"? The host counts as one of the spots. */
export function canJoin(rules: InviteRules, all: Rsvp[], who: string, now = new Date()): JoinCheck {
  const state = inviteState(rules, all, now);
  if (state === "cancelled" || state === "released") return { ok: false, reason: "closed" };
  if (rules.mode === "closed" && !(rules.invitedPlayerIds ?? []).includes(who)) return { ok: false, reason: "not_invited" };
  const current = latestResponses(all);
  if (current.get(who) === "going") return { ok: true };
  return goingCount(all) >= rules.spots ? { ok: false, reason: "full" } : { ok: true };
}

/** What a guest pays when they join (host pays everything in "host" mode). */
export function amountForGuest(rules: InviteRules, sharePriceOre: number): number {
  return rules.pay === "host" ? 0 : sharePriceOre;
}

/** Guests are only charged once the booking is confirmed. */
export function shouldChargeNow(rules: InviteRules, state: InviteState): boolean {
  return rules.pay === "split" && state === "confirmed";
}
