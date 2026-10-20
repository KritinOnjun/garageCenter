import { expect, it } from "vitest";
import { highlight } from "@/features/search/highlight";

const marked = (text: string, query: string) =>
  highlight(text, query)
    .map((part) => (part.match ? `[${part.text}]` : part.text))
    .join("");

it.each([
  ["สมชาย ใจดี", "ใจดี", "สมชาย [ใจดี]"],
  ["Toyota Vios", "vios", "Toyota [Vios]"],
  ["1กข 1234", "1กข1234", "[1กข 1234]"],
  ["1กข 1234", "กข 12", "1[กข 12]34"],
  ["081-234-5678", "0812345", "[081-234-5]678"],
  ["081-234-5678", "+66 81 234", "[081-234]-5678"],
  ["MR053REH105123456", "reh105", "MR053[REH105]123456"],
  ["JOB-202610-0007", "202610-0007", "JOB-[202610-0007]"],
])("%j / %j → %s", (text, query, expected) => {
  expect(marked(text, query)).toBe(expected);
});

it("leaves text unmarked when the database matched another way (brand alias)", () => {
  expect(marked("Toyota", "โตโยต้า")).toBe("Toyota");
});

it("ignores one-character queries", () => {
  expect(marked("Toyota", "t")).toBe("Toyota");
});
