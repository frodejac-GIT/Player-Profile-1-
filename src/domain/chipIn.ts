import { formatNok, type Ore } from "./money";

export type Channel = "vipps" | "sms" | "email" | "app";
export type Tone = "friendly" | "cheeky" | "champion";
export type Contact = { phone?: string | null; email?: string | null; hasVipps?: boolean };

/** Priority: Vipps (or Swish/MobilePay) first, then SMS, then email. In-app is always an extra copy. */
export const CHANNEL_PRIORITY: Exclude<Channel, "app">[] = ["vipps", "sms", "email"];

export function pickChannel(preferred: Exclude<Channel, "app">, c: Contact): Exclude<Channel, "app"> | null {
  for (const ch of CHANNEL_PRIORITY.slice(CHANNEL_PRIORITY.indexOf(preferred))) {
    if (ch === "vipps" && c.hasVipps && c.phone) return ch;
    if (ch === "sms" && c.phone) return ch;
    if (ch === "email" && c.email) return ch;
  }
  return null;
}

export type GameContext = { firstName: string; venue: string; rank: number; average: string; highlight: string };

export const ordinal = (n: number) => n + (["th", "st", "nd", "rd"][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] ?? "th");

/** Light-hearted chip-in text that uses the player's own result from the night. */
export function chipInMessage(tone: Tone, g: GameContext, amount: Ore): string {
  const a = formatNok(amount);
  if (tone === "cheeky") {
    if (g.rank === 2) return `So close to the top, ${g.firstName}! A ${g.average} average and a silver medal 🥈 The bill came in first though: ${a}.`;
    if (g.rank === 3) return `${g.firstName}, you ${g.highlight} – bronze looks good on you 🥉 Bronze also costs ${a}.`;
    if (g.rank >= 4) return `${g.firstName}, your darts were brave and your appetite even braver 😄 ${a} for the nachos you “barely touched”.`;
    return `${g.firstName}, you ${g.highlight}. Legends pay their share too: ${a} 🎯`;
  }
  if (tone === "champion") return `Your champion covered the tab 🏆 ${g.firstName}, ${ordinal(g.rank)} place comes with a ${a} share. Rematch soon?`;
  return `Hey ${g.firstName}! What a night at ${g.venue} 🎯 You finished ${ordinal(g.rank)} with a ${g.average} average and ${g.highlight}. Your share of the food & drinks is ${a} – thanks for chipping in!`;
}
