import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { canUseTableTab, chipInAmounts, splitByItem, splitEven, type TabItem } from "@/domain/billSplit";
import { chipInMessage, pickChannel, type Tone } from "@/domain/chipIn";
import { formatNok } from "@/domain/money";
import { payments } from "@/integrations/payments";
import { email, sms } from "@/integrations/messaging";
import { env } from "@/lib/env";
import { HttpError } from "@/lib/http";

const { tabs, orderItems, bookings, billSplits, chipIns, players } = schema;

/** Get or create the tab an order should go on. Only the booker may use the table tab. */
export async function tabFor(bookingId: string, playerId: string, kind: "table" | "personal") {
  const booking = await db().query.bookings.findFirst({ where: eq(bookings.id, bookingId) });
  if (!booking) throw new HttpError(404, "booking_not_found");
  if (kind === "table" && !canUseTableTab(playerId, booking)) throw new HttpError(403, "only_booker_can_order_to_table");
  const existing = await db().query.tabs.findFirst({ where: and(eq(tabs.bookingId, bookingId), eq(tabs.ownerPlayerId, playerId), eq(tabs.kind, kind), eq(tabs.status, "open")) });
  if (existing) return existing;
  const [t] = await db().insert(tabs).values({ bookingId, ownerPlayerId: playerId, kind }).returning();
  return t!;
}

export async function addItems(tabId: string, playerId: string, items: { sku: string; name: string; unitPriceOre: number; quantity: number }[]) {
  const tab = await db().query.tabs.findFirst({ where: eq(tabs.id, tabId) });
  if (!tab || tab.ownerPlayerId !== playerId) throw new HttpError(403, "not_your_tab");
  if (tab.status !== "open") throw new HttpError(409, "tab_closed");
  // TODO: send the order to the venue's POS and use its prices as the source of truth.
  await db().insert(orderItems).values(items.map((i) => ({ ...i, tabId, orderedByPlayerId: playerId })));
}

export type SplitInput = {
  tabId: string; people: string[]; mode: "even" | "item"; assignments?: Record<string, string[]>;
  tone: Tone; preferredChannel: "vipps" | "sms" | "email"; skip?: string[];
  results: Record<string, { rank: number; average: string; highlight: string }>; venueName: string;
};

/** Host splits the table tab and sends light-hearted chip-in requests: Vipps → SMS → email. */
export async function splitAndSend(hostId: string, input: SplitInput) {
  const tab = await db().query.tabs.findFirst({ where: eq(tabs.id, input.tabId) });
  if (!tab || tab.kind !== "table" || tab.ownerPlayerId !== hostId) throw new HttpError(403, "only_booker_can_split");
  const rows = await db().select().from(orderItems).where(eq(orderItems.tabId, tab.id));
  const items: TabItem[] = rows.map((r) => ({ id: r.id, name: r.name, unitPriceOre: r.unitPriceOre, quantity: r.quantity }));
  const people = [...new Set([hostId, ...input.people])];
  const shares = input.mode === "even" ? splitEven(items, people) : splitByItem(items, people, input.assignments);
  const owed = chipInAmounts(shares, hostId, input.skip);

  const [split] = await db().insert(billSplits).values({ tabId: tab.id, mode: input.mode, tone: input.tone, createdByPlayerId: hostId }).returning();
  const host = await db().query.players.findFirst({ where: eq(players.id, hostId) });
  const sent: { playerId: string; channel: string; amountOre: number; status: string }[] = [];

  for (const [playerId, amountOre] of Object.entries(owed)) {
    const p = await db().query.players.findFirst({ where: eq(players.id, playerId) });
    if (!p) continue;
    const g = input.results[playerId] ?? { rank: 0, average: "–", highlight: "played like a legend" };
    const message = chipInMessage(input.tone, { firstName: p.displayName.split(" ")[0]!, venue: input.venueName, ...g }, amountOre);
    // TODO: know whether the player has Vipps (e.g. from a previous successful Vipps payment or a lookup).
    const ch = pickChannel(input.preferredChannel, { phone: p.phone, email: p.email, hasVipps: Boolean(p.phone) }) ?? "app";
    const [row] = await db().insert(chipIns).values({ splitId: split!.id, playerId, amountOre, channel: ch, message }).returning();
    const payUrl = `${env().APP_URL}/pay/${row!.id}`;
    let status: "sent" | "failed" = "sent", providerRef: string | undefined;
    try {
      if (ch === "vipps") providerRef = (await payments().requestPayment({ reference: row!.id, amountOre, phone: p.phone!, description: message })).providerRef;
      else if (ch === "sms") await sms().send(p.phone!, `${message} Pay here: ${payUrl}`);
      else if (ch === "email") await email().send(p.email!, `${host?.displayName ?? "A friend"} asks you to chip in ${formatNok(amountOre)} 🎯`, `${message}\n\nPay here: ${payUrl}`);
    } catch (e) { console.error("chip-in send failed", e); status = "failed"; }
    await db().update(chipIns).set({ status, providerRef, sentAt: new Date() }).where(eq(chipIns.id, row!.id));
    sent.push({ playerId, channel: ch, amountOre, status });
  }
  await db().update(tabs).set({ status: "closed" }).where(eq(tabs.id, tab.id));
  return { splitId: split!.id, shares, sent };
}

export async function markChipInPaid(chipInId: string) {
  await db().update(chipIns).set({ status: "paid", paidAt: new Date() }).where(eq(chipIns.id, chipInId));
}
