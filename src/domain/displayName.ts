/** Scoreboard names: trimmed, inner whitespace collapsed, max 20 characters (what fits on the machine screen). */
export const MAX_NAME_LENGTH = 20;

export function cleanDisplayName(input: string | null | undefined): string | null {
  const name = (input ?? "").replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim().slice(0, MAX_NAME_LENGTH).trim();
  return name || null;
}
