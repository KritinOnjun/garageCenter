import type { AppLocale } from "@/i18n/routing";

// Money is never added up with JS floats: the database (numeric) is the source
// of truth, and client-side arithmetic uses integer satang (1 baht = 100 satang).

const INTL_LOCALE = { th: "th-TH", en: "en-GB" } as const satisfies Record<AppLocale, string>;

const formatters = new Map<AppLocale, Intl.NumberFormat>();

function getFormatter(locale: AppLocale) {
  let formatter = formatters.get(locale);
  if (!formatter) {
    formatter = new Intl.NumberFormat(INTL_LOCALE[locale], {
      style: "currency",
      currency: "THB",
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    formatters.set(locale, formatter);
  }
  return formatter;
}

/** Format a baht amount: a DB numeric ("1250.00") or number → "฿1,250.00". */
export function formatMoney(amount: string | number, locale: AppLocale): string {
  // Strings are formatted as exact decimals (no float conversion).
  return getFormatter(locale).format(amount as Intl.StringNumericLiteral);
}

const MONEY_PATTERN = /^(-)?(\d+)(?:\.(\d{1,2}))?$/;

/**
 * Parse a baht amount ("1,250.5", "฿1,250.50", 1250.5) into integer satang
 * using string arithmetic only. Throws on more than 2 decimals or bad input.
 */
export function toSatang(value: string | number): number {
  const text = String(value).replace(/[฿,\s]/g, "");
  const match = MONEY_PATTERN.exec(text);
  if (!match) throw new RangeError(`Invalid money amount: ${String(value)}`);
  const [, sign, baht, fraction = ""] = match;
  const satang = Number(baht) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(satang)) {
    throw new RangeError(`Money amount out of range: ${String(value)}`);
  }
  return sign && satang !== 0 ? -satang : satang;
}

/** Integer satang → decimal string for the database ("-1250.50"). */
export function satangToDecimal(satang: number): string {
  if (!Number.isSafeInteger(satang)) {
    throw new RangeError(`Satang must be an integer: ${satang}`);
  }
  const abs = Math.abs(satang);
  const baht = Math.trunc(abs / 100);
  const fraction = String(abs % 100).padStart(2, "0");
  return `${satang < 0 ? "-" : ""}${baht}.${fraction}`;
}

export function formatSatang(satang: number, locale: AppLocale): string {
  return formatMoney(satangToDecimal(satang), locale);
}
