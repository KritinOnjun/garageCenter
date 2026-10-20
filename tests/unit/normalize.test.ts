import { describe, expect, it } from "vitest";
import {
  normalizePhone,
  normalizePlate,
  normalizeSearchText,
  normalizeThai,
  normalizeVin,
} from "@/lib/normalize";

// Same cases as supabase/tests/00_normalization_test.sql: TS and SQL must agree.
const NIKHAHIT = "ํ";
const SARA_AA = "า";
const SARA_AM = "ำ";
const MAI_THO = "้";

describe("normalizeThai", () => {
  it("fixes สระอำ typed as ํ + า", () => {
    expect(normalizeThai(`น${NIKHAHIT}${SARA_AA}`)).toBe("นำ");
  });
  it("fixes ํ + tone + า and ำ + tone", () => {
    expect(normalizeThai(`น${NIKHAHIT}${MAI_THO}${SARA_AA}มัน`)).toBe("น้ำมัน");
    expect(normalizeThai(`น${SARA_AM}${MAI_THO}มัน`)).toBe("น้ำมัน");
  });
  it("converts Thai digits", () => {
    expect(normalizeThai("๐๑๒๓๔๕๖๗๘๙")).toBe("0123456789");
  });
});

it("normalizeSearchText", () => {
  expect(normalizeSearchText("  Toyota   VIOS ")).toBe("toyota vios");
  expect(normalizeSearchText("   ")).toBeNull();
  expect(normalizeSearchText(null)).toBeNull();
});

it.each([
  ["081-234-5678", "0812345678"],
  ["+66 81 234 5678", "0812345678"],
  ["+66 2 123 4567", "021234567"],
  ["+66 81 234", "081234"], // part of a number, typed with the country code
  ["6681234", "6681234"], // without "+", a short number is not assumed to be +66
  ["๐๘๑ ๒๓๔ ๕๖๗๘", "0812345678"],
  ["ไม่มี", null],
])("normalizePhone(%j) → %j", (input, expected) => {
  expect(normalizePhone(input)).toBe(expected);
});

it("normalizePlate / normalizeVin", () => {
  expect(normalizePlate("1กข 1234")).toBe("1กข1234");
  expect(normalizePlate(" 1 กข-1234 ")).toBe("1กข1234");
  expect(normalizePlate("  ")).toBeNull();
  expect(normalizeVin(" mr0 fz22g-12 ")).toBe("MR0FZ22G12");
});
