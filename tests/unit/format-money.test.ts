import { describe, expect, it } from "vitest";
import { formatMoney, formatSatang, satangToDecimal, toSatang } from "@/lib/format/money";

describe("formatMoney", () => {
  it("formats THB with the baht sign in both locales", () => {
    expect(formatMoney("1250", "th")).toBe("฿1,250.00");
    expect(formatMoney(1250.5, "en")).toBe("฿1,250.50");
  });

  it("formats DB numeric strings exactly", () => {
    expect(formatMoney("12345678901.23", "th")).toBe("฿12,345,678,901.23");
  });
});

describe("toSatang", () => {
  it.each([
    ["1250", 125000],
    ["1,250.5", 125050],
    ["฿1,250.50", 125050],
    [" 0.07 ", 7],
    [1250.1, 125010],
    ["-15.25", -1525],
    ["-0", 0],
  ])("%j → %i satang", (input, expected) => {
    expect(toSatang(input)).toBe(expected);
  });

  it("avoids float errors (0.1 + 0.2)", () => {
    expect(toSatang("0.1") + toSatang("0.2")).toBe(toSatang("0.3"));
  });

  it.each(["1.005", "abc", "", "1e5", "1.2.3"])("rejects %j", (input) => {
    expect(() => toSatang(input)).toThrow(RangeError);
  });
});

describe("satangToDecimal / formatSatang", () => {
  it("round-trips", () => {
    expect(satangToDecimal(125050)).toBe("1250.50");
    expect(satangToDecimal(-7)).toBe("-0.07");
    expect(satangToDecimal(0)).toBe("0.00");
    expect(formatSatang(125050, "th")).toBe("฿1,250.50");
  });

  it("rejects non-integers", () => {
    expect(() => satangToDecimal(1.5)).toThrow(RangeError);
  });
});
