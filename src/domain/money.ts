export type Ore = number; // integer, 1 NOK = 100 øre

export function formatNok(ore: Ore): string {
  const kr = ore / 100;
  const s = Number.isInteger(kr) ? kr.toLocaleString("en").replace(/,/g, " ") : kr.toFixed(2);
  return `NOK ${s}`;
}

/** Split an amount into n integer parts that add up exactly; the first parts get the extra øre. */
export function allocate(total: Ore, n: number): Ore[] {
  if (!Number.isInteger(total) || total < 0) throw new Error("total must be a non-negative integer");
  if (!Number.isInteger(n) || n <= 0) throw new Error("n must be a positive integer");
  const base = Math.floor(total / n), rest = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < rest ? 1 : 0));
}
