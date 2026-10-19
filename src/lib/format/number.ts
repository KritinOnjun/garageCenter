import type { AppLocale } from "@/i18n/routing";

const INTL_LOCALE = { th: "th-TH", en: "en-GB" } as const satisfies Record<AppLocale, string>;

const formatters = new Map<AppLocale, Intl.NumberFormat>();

/** Integer with thousands separators (mileage, counts): 123456 → "123,456". */
export function formatInteger(value: number, locale: AppLocale): string {
  let formatter = formatters.get(locale);
  if (!formatter) {
    formatter = new Intl.NumberFormat(INTL_LOCALE[locale], { maximumFractionDigits: 0 });
    formatters.set(locale, formatter);
  }
  return formatter.format(value);
}

const THAI_DIGIT_ZERO = 0x0e50; // ๐

/** Thai digits (๐–๙) → Arabic digits (0–9), so "๑๒๓" can be typed into numeric fields. */
export function normalizeThaiDigits(text: string): string {
  return text.replace(/[๐-๙]/g, (digit) => String(digit.charCodeAt(0) - THAI_DIGIT_ZERO));
}
