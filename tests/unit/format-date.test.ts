import { describe, expect, it } from "vitest";
import { bangkokIsoDate, formatCalendarDate, formatDate, toBuddhistYear } from "@/lib/format/date";

describe("formatDate", () => {
  const at = "2026-10-16T05:30:00Z"; // 12:30 in Bangkok

  it("shows the Buddhist Era in Thai", () => {
    expect(formatDate(at, "th")).toBe("16 ต.ค. 2569");
  });

  it("shows day-month-year Gregorian in English", () => {
    expect(formatDate(at, "en")).toBe("16 Oct 2026");
  });

  it("formats date and time in Bangkok time (24h)", () => {
    expect(formatDate(at, "th", "dateTime")).toBe("16 ต.ค. 2569 12:30");
    expect(formatDate(at, "en", "dateTime")).toBe("16 Oct 2026, 12:30");
  });

  it("uses the Bangkok day, not the UTC day, around midnight", () => {
    // 18:30 UTC on the 15th is already 01:30 on the 16th in Bangkok.
    expect(formatDate("2026-10-15T18:30:00Z", "en")).toBe("16 Oct 2026");
  });

  it("formats the long form with weekday", () => {
    expect(formatDate(at, "th", "long")).toBe("วันศุกร์ที่ 16 ตุลาคม 2569");
    expect(formatDate(at, "en", "long")).toBe("Friday, 16 October 2026");
  });

  it("rejects invalid input", () => {
    expect(() => formatDate("not a date", "en")).toThrow(RangeError);
  });
});

describe("formatCalendarDate", () => {
  it("does not shift SQL dates across time zones", () => {
    expect(formatCalendarDate("2026-01-01", "th")).toBe("1 ม.ค. 2569");
    expect(formatCalendarDate("2026-12-31", "en")).toBe("31 Dec 2026");
  });

  it("rejects anything that is not YYYY-MM-DD", () => {
    expect(() => formatCalendarDate("2026-1-1", "en")).toThrow(RangeError);
  });
});

describe("bangkokIsoDate", () => {
  it("returns the Bangkok calendar date", () => {
    expect(bangkokIsoDate("2026-10-31T17:30:00Z")).toBe("2026-11-01");
    expect(bangkokIsoDate("2026-10-31T16:59:59Z")).toBe("2026-10-31");
  });
});

it("converts Gregorian to Buddhist Era years", () => {
  expect(toBuddhistYear(2026)).toBe(2569);
});
