export type Scope = "venue" | "city" | "national" | "global" | "friends";
export type Period = "weekly" | "monthly" | "all-time";
export type Entry = { playerId: string; score: number };
export type Ranked = Entry & { rank: number };

/** Standard competition ranking: ties share a rank, next rank skips (1, 2, 2, 4). */
export function rank(entries: Entry[]): Ranked[] {
  const sorted = [...entries].sort((a, b) => b.score - a.score || a.playerId.localeCompare(b.playerId));
  let prev: number | null = null, prevRank = 0;
  return sorted.map((e, i) => {
    const r = e.score === prev ? prevRank : i + 1;
    prev = e.score; prevRank = r;
    return { ...e, rank: r };
  });
}

/** Start of the competition period in UTC for a venue-local calendar (weeks start Monday). */
export function periodStart(period: Period, now: Date, timeZone = "Europe/Oslo"): Date | null {
  if (period === "all-time") return null;
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" })
    .formatToParts(now).map((p) => [p.type, p.value]));
  const y = Number(parts.year), m = Number(parts.month), d = Number(parts.day);
  const dow = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(parts.weekday!);
  const localMidnight = period === "weekly" ? Date.UTC(y, m - 1, d - dow) : Date.UTC(y, m - 1, 1);
  // shift from "local wall time as UTC" to the real instant
  const offsetMin = tzOffsetMinutes(new Date(localMidnight), timeZone);
  return new Date(localMidnight - offsetMin * 60_000);
}

function tzOffsetMinutes(at: Date, timeZone: string): number {
  const f = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  const p = Object.fromEntries(f.formatToParts(at).map((x) => [x.type, x.value]));
  const asUtc = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute));
  return Math.round((asUtc - at.getTime()) / 60_000);
}
