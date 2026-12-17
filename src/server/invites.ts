import { randomBytes } from "node:crypto";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { canJoin, inviteState, latestResponses, type InviteRules, type Rsvp } from "@/domain/invite";
import { HttpError } from "@/lib/http";
import { getPlayer } from "./players";

const { invites, inviteResponses, bookings, venues, players } = schema;
const slug = () => randomBytes(9).toString("base64url"); // ~72 bits: unguessable share links

export type NewInvite = {
  bookingId: string; theme: string; mode: "open" | "closed"; spots: number; pay: "host" | "split";
  confirm: "now" | "reserve"; minPlayers: number; deadlineAt: Date; message?: string; invitedPlayerIds?: string[];
};

export async function createInvite(hostPlayerId: string, input: NewInvite) {
  const booking = await db().query.bookings.findFirst({ where: eq(bookings.id, input.bookingId) });
  if (!booking || booking.hostPlayerId !== hostPlayerId) throw new HttpError(403, "not_your_booking");
  const sharePriceOre = Math.ceil(booking.priceOre / Math.max(1, input.spots));
  const id = slug();
  await db().transaction(async (tx) => {
    await tx.insert(invites).values({ id, ...input, minPlayers: Math.min(input.minPlayers, input.spots), hostPlayerId, sharePriceOre });
    await tx.insert(inviteResponses).values({ inviteId: id, playerId: hostPlayerId, response: "going" });
    if (input.confirm === "now") await tx.update(bookings).set({ status: "confirmed" }).where(eq(bookings.id, booking.id));
  });
  // TODO: closed invites – store invitedPlayerIds (invite_recipients table) and notify them in the app.
  return { id };
}

async function load(id: string) {
  const inv = await db().query.invites.findFirst({ where: eq(invites.id, id) });
  if (!inv) throw new HttpError(404, "invite_not_found");
  const responses = await db().select({ r: inviteResponses, name: players.displayName }).from(inviteResponses)
    .leftJoin(players, eq(players.id, inviteResponses.playerId)).where(eq(inviteResponses.inviteId, id)).orderBy(asc(inviteResponses.createdAt));
  const rsvps: Rsvp[] = responses.map(({ r }) => ({ who: r.playerId ?? `guest:${r.guestName}`, response: r.response }));
  const names = new Map(responses.map(({ r, name }) => [r.playerId ?? `guest:${r.guestName}`, name ?? r.guestName ?? "Guest"]));
  const rules: InviteRules = { ...inv, cancelledAt: inv.cancelledAt };
  return { inv, rules, rsvps, names };
}

/** Public view for the share page – who's coming, status and what you'd pay. */
export async function inviteView(id: string) {
  const { inv, rules, rsvps, names } = await load(id);
  const booking = await db().query.bookings.findFirst({ where: eq(bookings.id, inv.bookingId) });
  const venue = booking ? await db().query.venues.findFirst({ where: eq(venues.id, booking.venueId) }) : null;
  const host = await getPlayer(inv.hostPlayerId);
  const latest = latestResponses(rsvps);
  const by = (k: Rsvp["response"]) => [...latest].filter(([, v]) => v === k).map(([w]) => names.get(w) ?? "Guest");
  return {
    id: inv.id, theme: inv.theme, message: inv.message, mode: inv.mode, spots: inv.spots, pay: inv.pay, confirm: inv.confirm,
    minPlayers: inv.minPlayers, deadlineAt: inv.deadlineAt, sharePriceOre: inv.sharePriceOre,
    state: inviteState(rules, rsvps), going: by("going"), maybe: by("maybe"), declined: by("no"),
    hostName: host?.displayName ?? "Your friend", venue: venue?.name ?? "", startsAt: booking?.startsAt ?? null,
    concept: booking?.concept ?? "", durationMinutes: booking?.durationMinutes ?? 0,
  };
}

export async function respond(id: string, who: { playerId: string | null; guestName?: string }, response: Rsvp["response"]) {
  const { inv, rules, rsvps } = await load(id);
  const key = who.playerId ?? `guest:${(who.guestName ?? "").trim()}`;
  if (!who.playerId && !who.guestName?.trim()) throw new HttpError(422, "name_required");
  if (response === "going") {
    const check = canJoin(rules, rsvps, key);
    if (!check.ok) throw new HttpError(409, check.reason);
  }
  await db().insert(inviteResponses).values({ inviteId: id, playerId: who.playerId, guestName: who.playerId ? null : who.guestName!.trim().slice(0, 30), response });
  const after = [...rsvps, { who: key, response }];
  const state = inviteState(rules, after);
  if (state === "confirmed") {
    await db().update(bookings).set({ status: "confirmed" }).where(eq(bookings.id, inv.bookingId));
    // TODO: when pay === "split", create payment requests for everyone going (see server/bills.ts sendChipIns pattern).
  }
  return { state };
}
