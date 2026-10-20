// Text normalization, mirroring the SQL functions in
// supabase/migrations/20261020010000_core_helpers.sql. Keep the two in sync:
// the database normalizes what it stores and searches; the UI uses these to
// highlight matches and to check for duplicates before saving.

const THAI_DIGIT_ZERO = 0x0e50; // ๐

/** Thai digits (๐–๙) → Arabic digits (0–9), so "๑๒๓" can be typed into numeric fields. */
export function normalizeThaiDigits(text: string): string {
  return text.replace(/[๐-๙]/g, (digit) => String(digit.charCodeAt(0) - THAI_DIGIT_ZERO));
}

/**
 * Unicode NFC, Thai digits → 0-9, and the common สระอำ mistyping: ำ typed as
 * nikhahit + sara aa (ํ + า), possibly with a tone mark between them or after ำ.
 */
export function normalizeThai(text: string): string {
  return normalizeThaiDigits(text.normalize("NFC"))
    .replace(/ํ([่-๋]?)า/g, "$1ำ")
    .replace(/ำ([่-๋])/g, "$1ำ");
}

/** For search: normalized, lower-case, single spaces; null when empty. */
export function normalizeSearchText(text: string | null | undefined): string | null {
  if (text == null) return null;
  const normalized = normalizeThai(text).toLowerCase().replace(/\s+/g, " ").trim();
  return normalized === "" ? null : normalized;
}

/**
 * Digits only; +66 / 66 country code → leading 0. "+66 81-234-5678" → "0812345678".
 * A typed "+66" always means the country code, also for part of a number ("+66 81 234" → "081234").
 */
export function normalizePhone(text: string | null | undefined): string | null {
  if (text == null) return null;
  const thai = normalizeThai(text);
  const digits = thai.replace(/\D/g, "");
  const normalized = /^\s*\+\s*66/.test(thai)
    ? `0${digits.slice(2)}`
    : digits.replace(/^66(\d{8,9})$/, "0$1");
  return normalized === "" ? null : normalized;
}

/** Plates compare without spaces / dashes / dots: "1กข 1234" = "1กข-1234". */
export function normalizePlate(text: string | null | undefined): string | null {
  if (text == null) return null;
  const plate = normalizeThai(text)
    .replace(/[\s.-]/g, "")
    .toUpperCase();
  return plate === "" ? null : plate;
}

/** VIN (เลขตัวถัง): upper-case, no spaces or dashes. */
export function normalizeVin(text: string | null | undefined): string | null {
  if (text == null) return null;
  const vin = normalizeThai(text).replace(/[\s-]/g, "").toUpperCase();
  return vin === "" ? null : vin;
}
