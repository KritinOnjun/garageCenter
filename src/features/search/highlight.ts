import { normalizePhone, normalizeThai } from "@/lib/normalize";

export type HighlightPart = { text: string; match: boolean };

// Characters ignored when matching, so "1กข1234" highlights inside "1กข 1234"
// and "0812345678" inside "081-234-5678".
const IGNORED = /[\s.\-/()+]/;

function compactWithMap(text: string): { compact: string; map: number[] } {
  let compact = "";
  const map: number[] = [];
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]!;
    if (IGNORED.test(char)) continue;
    compact += normalizeThai(char).toLowerCase();
    map.push(index);
  }
  return { compact, map };
}

function split(text: string, start: number, end: number): HighlightPart[] {
  return [
    { text: text.slice(0, start), match: false },
    { text: text.slice(start, end), match: true },
    { text: text.slice(end), match: false },
  ].filter((part) => part.text !== "");
}

/**
 * Splits `text` into parts with the first match of `query` marked, the same way
 * the database matches: case, spacing and dashes ignored; "+66 81…" matches "081…".
 * No match (e.g. the database matched by a brand alias) → the text unmarked.
 */
export function highlight(text: string, query: string): HighlightPart[] {
  const { compact, map } = compactWithMap(text);
  const candidates = [compactWithMap(query).compact];
  const phone = /^[\s0-9๐-๙+().\-]+$/.test(query) ? normalizePhone(query) : null;
  if (phone) candidates.push(phone);

  for (const needle of candidates) {
    if (needle.length < 2) continue;
    const at = compact.indexOf(needle);
    if (at === -1) continue;
    const start = map[at]!;
    const end = map[at + needle.length - 1]! + 1;
    return split(text, start, end);
  }
  return [{ text, match: false }];
}
