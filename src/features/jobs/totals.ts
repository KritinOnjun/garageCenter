import { normalizeThaiDigits } from "@/lib/normalize";

// Live totals for the repair-items editor, in integer satang (no float drift).
// Must match the database: line_total = round(quantity × unit_price, 2).

const DECIMAL_2 = /^\d+(\.\d{1,2})?$/;

/** "1,250.5" → 125050 (hundredths); null when not a valid ≥ 0 amount with ≤ 2 decimals. */
export function toHundredths(text: string): number | null {
  const cleaned = normalizeThaiDigits(text).replace(/[,\s฿]/g, "");
  if (!DECIMAL_2.test(cleaned)) return null;
  const [whole = "0", fraction = ""] = cleaned.split(".");
  const value = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(value) ? value : null;
}

/** Hundredths → plain decimal string for the database ("1250.50"). */
export function hundredthsToDecimal(value: number): string {
  return `${Math.trunc(value / 100)}.${String(value % 100).padStart(2, "0")}`;
}

/** quantity × unit price in satang, rounded half up like Postgres round(…, 2). */
export function lineTotalSatang(quantity: string, unitPrice: string): number | null {
  const qty = toHundredths(quantity);
  const price = toHundredths(unitPrice);
  if (qty === null || price === null) return null;
  const product = qty * price; // in 1/100 satang
  return Math.floor((product + 50) / 100);
}
