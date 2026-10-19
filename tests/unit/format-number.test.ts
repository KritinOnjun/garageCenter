import { expect, it } from "vitest";
import { formatInteger } from "@/lib/format/number";
import { normalizeThaiDigits } from "@/lib/normalize";

it("formats integers with separators", () => {
  expect(formatInteger(123456, "th")).toBe("123,456");
  expect(formatInteger(123456, "en")).toBe("123,456");
});

it("converts Thai digits to Arabic digits", () => {
  expect(normalizeThaiDigits("๐๘๑-๒๓๔-๕๖๗๘")).toBe("081-234-5678");
  expect(normalizeThaiDigits("1กข ๑๒๓๔")).toBe("1กข 1234");
});
