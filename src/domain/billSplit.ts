import { allocate, type Ore } from "./money";

export type TabItem = { id: string; name: string; unitPriceOre: Ore; quantity: number };
export type Shares = Record<string, Ore>; // playerId -> amount

export const lineTotal = (i: TabItem): Ore => i.unitPriceOre * i.quantity;
export const tabTotal = (items: TabItem[]): Ore => items.reduce((s, i) => s + lineTotal(i), 0);

/** Only the player who booked the session may order to, and split, the shared table tab. */
export function canUseTableTab(playerId: string, booking: { hostPlayerId: string }): boolean {
  return playerId === booking.hostPlayerId;
}

export function splitEven(items: TabItem[], people: string[]): Shares {
  if (!people.length) throw new Error("at least one person is needed");
  const parts = allocate(tabTotal(items), people.length);
  return Object.fromEntries(people.map((p, i) => [p, parts[i]!]));
}

/**
 * Split by item. `assignments[itemId]` lists who shared that item; items with no
 * assignment are shared by everyone. Every øre is accounted for.
 */
export function splitByItem(items: TabItem[], people: string[], assignments: Record<string, string[]> = {}): Shares {
  if (!people.length) throw new Error("at least one person is needed");
  const shares: Shares = Object.fromEntries(people.map((p) => [p, 0]));
  for (const item of items) {
    const who = (assignments[item.id] ?? people).filter((p) => p in shares);
    const sharers = who.length ? who : people;
    allocate(lineTotal(item), sharers.length).forEach((amt, i) => { shares[sharers[i]!]! += amt; });
  }
  return shares;
}

/** What each guest owes the host (the host's own share is excluded). */
export function chipInAmounts(shares: Shares, hostId: string, skip: string[] = []): Shares {
  return Object.fromEntries(Object.entries(shares).filter(([p, a]) => p !== hostId && !skip.includes(p) && a > 0));
}
