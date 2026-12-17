import { randomInt } from "node:crypto";

// Global Player ID: FLY-XXXX-XXXC. Crockford-style alphabet without look-alikes (0/O, 1/I/L, U),
// last character is a check character so typos are caught when a player types their ID.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ"; // 30 symbols

function checkChar(body: string): string {
  let sum = 0;
  for (let i = 0; i < body.length; i++) sum += (ALPHABET.indexOf(body[i]!) + 1) * (i + 1);
  return ALPHABET[sum % ALPHABET.length]!;
}

export function generatePlayerCode(rand: (max: number) => number = randomInt): string {
  let body = "";
  for (let i = 0; i < 7; i++) body += ALPHABET[rand(ALPHABET.length)];
  const full = body + checkChar(body);
  return `FLY-${full.slice(0, 4)}-${full.slice(4)}`;
}

export function normalizePlayerCode(input: string): string {
  return input.trim().toUpperCase().replace(/\s+/g, "").replace(/^FLY-?/, "FLY-").replace(/^(FLY-\w{4})-?(\w{4})$/, "$1-$2");
}

export function isValidPlayerCode(input: string): boolean {
  const m = /^FLY-([2-9A-HJKMNP-TV-Z]{4})-([2-9A-HJKMNP-TV-Z]{4})$/.exec(normalizePlayerCode(input));
  if (!m) return false;
  const full = m[1]! + m[2]!;
  return checkChar(full.slice(0, 7)) === full[7];
}
