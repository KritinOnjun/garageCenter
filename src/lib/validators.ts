import { normalizeThaiDigits } from "./normalize";

/**
 * Thai 13-digit tax ID / national ID checksum: the last digit is
 * (11 − Σ digit[i] × (13 − i) mod 11) mod 10 over the first 12 digits.
 */
export function isValidThaiTaxId(value: string): boolean {
  const digits = normalizeThaiDigits(value).replace(/[\s-]/g, "");
  if (!/^\d{13}$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i += 1) sum += Number(digits[i]) * (13 - i);
  return (11 - (sum % 11)) % 10 === Number(digits[12]);
}

/** Years above this are Buddhist Era (พ.ศ.): no Gregorian car year is this large. */
const BUDDHIST_ERA_THRESHOLD = 2400;
const BUDDHIST_ERA_OFFSET = 543;

export type ParsedYear = { year: number; fromBuddhistEra: boolean };

/**
 * Parses a car year typed as Gregorian (2019) or Buddhist Era (2562, Thai digits
 * allowed). Returns null for empty input, NaN year for unparsable input.
 */
export function parseVehicleYear(input: string): ParsedYear | null {
  const text = normalizeThaiDigits(input).trim();
  if (text === "") return null;
  if (!/^\d{4}$/.test(text)) return { year: Number.NaN, fromBuddhistEra: false };
  const value = Number(text);
  return value > BUDDHIST_ERA_THRESHOLD
    ? { year: value - BUDDHIST_ERA_OFFSET, fromBuddhistEra: true }
    : { year: value, fromBuddhistEra: false };
}

export const MIN_VEHICLE_YEAR = 1950;

/** Latest allowed model year: next year, in Bangkok time (matches the database check). */
export function maxVehicleYear(now: Date = new Date()): number {
  const year = Number(
    new Intl.DateTimeFormat("en", { timeZone: "Asia/Bangkok", year: "numeric" }).format(now),
  );
  return year + 1;
}
