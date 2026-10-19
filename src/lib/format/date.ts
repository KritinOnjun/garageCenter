import type { AppLocale } from "@/i18n/routing";

/** All dates are stored in UTC and displayed in Bangkok time. */
export const TIME_ZONE = "Asia/Bangkok";

/** Thai uses the Buddhist calendar (16 ต.ค. 2569); English uses day-month-year (16 Oct 2026). */
const INTL_LOCALE = {
  th: "th-TH-u-ca-buddhist",
  en: "en-GB",
} as const satisfies Record<AppLocale, string>;

export type DateStyle = "date" | "dateTime" | "time" | "long";

const STYLE_OPTIONS: Record<DateStyle, Intl.DateTimeFormatOptions> = {
  date: { day: "numeric", month: "short", year: "numeric" },
  dateTime: {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  },
  time: { hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
  long: { weekday: "long", day: "numeric", month: "long", year: "numeric" },
};

const formatters = new Map<string, Intl.DateTimeFormat>();

function getFormatter(locale: AppLocale, style: DateStyle, timeZone: string) {
  const key = `${locale}|${style}|${timeZone}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(INTL_LOCALE[locale], {
      ...STYLE_OPTIONS[style],
      timeZone,
    });
    formatters.set(key, formatter);
  }
  return formatter;
}

export type DateInput = Date | string | number;

function toDate(value: DateInput): Date {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Invalid date: ${String(value)}`);
  }
  return date;
}

/** Format a point in time (a `timestamptz` value) in Bangkok time. */
export function formatDate(value: DateInput, locale: AppLocale, style: DateStyle = "date"): string {
  return getFormatter(locale, style, TIME_ZONE).format(toDate(value));
}

const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Format a calendar date (a SQL `date`, "YYYY-MM-DD") as-is. It has no time
 * zone, so it must not be shifted the way `new Date("2026-10-16")` (UTC) would be.
 */
export function formatCalendarDate(
  isoDate: string,
  locale: AppLocale,
  style: "date" | "long" = "date",
): string {
  const match = CALENDAR_DATE.exec(isoDate);
  if (!match) throw new RangeError(`Invalid calendar date: ${isoDate}`);
  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day!));
  return getFormatter(locale, style, "UTC").format(date);
}

const isoDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The Bangkok calendar date of `now` as "YYYY-MM-DD". */
export function bangkokIsoDate(now: DateInput = new Date()): string {
  return isoDateFormatter.format(toDate(now));
}

export const BUDDHIST_ERA_OFFSET = 543;

export function toBuddhistYear(gregorianYear: number): number {
  return gregorianYear + BUDDHIST_ERA_OFFSET;
}
