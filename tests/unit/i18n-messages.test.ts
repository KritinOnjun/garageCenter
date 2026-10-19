import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import th from "../../messages/th.json";
import { checkMessages, messageArguments } from "@/lib/i18n/check-messages";

describe("message catalogs", () => {
  it("th and en have identical keys and placeholders", () => {
    expect(checkMessages({ th, en })).toEqual([]);
  });
});

describe("checkMessages", () => {
  it("reports missing keys in either file", () => {
    expect(checkMessages({ th: { a: "ก", b: "ข" }, en: { a: "A" } })).toEqual([
      "[en] missing key: b",
    ]);
  });

  it("reports placeholder mismatches", () => {
    expect(checkMessages({ th: { hi: "สวัสดี {name}" }, en: { hi: "Hi {nmae}" } })).toEqual([
      "placeholders differ in hi: th={name} en={nmae}",
    ]);
  });

  it("finds arguments inside plural branches", () => {
    expect(
      [...messageArguments("{count, plural, one {# job for {name}} other {# jobs}}")].sort(),
    ).toEqual(["count", "name"]);
  });
});
