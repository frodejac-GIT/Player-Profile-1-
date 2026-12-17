export const ordinal = (n: number) => n + (["th", "st", "nd", "rd"][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] ?? "th");
export const firstName = (name: string) => name.split(" ")[0] ?? name;
export const fmtDate = (d: Date | null) => d ? d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Oslo" }) : "";
export const avg = (v: string | number | null) => v === null ? "–" : Number(v).toFixed(1);
