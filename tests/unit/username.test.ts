import { describe, expect, it } from "vitest";
import {
  hasThaiCharacters,
  isValidUsername,
  normalizeUsername,
  usernameToEmail,
} from "@/lib/auth/username";

describe("usernames", () => {
  it.each(["somchai", "som.chai", "som_chai-2", "abc", "007", "a".repeat(32)])(
    "accepts %j",
    (username) => expect(isValidUsername(username)).toBe(true),
  );

  it.each(["ab", "a".repeat(33), "Somchai", ".somchai", "-x1", "som chai", "som@chai", "สมชาย"])(
    "rejects %j",
    (username) => expect(isValidUsername(username)).toBe(false),
  );

  it("normalizes case and whitespace", () => {
    expect(normalizeUsername("  SomChai\t")).toBe("somchai");
  });

  it("maps to a placeholder email that is never mailed", () => {
    expect(usernameToEmail("somchai")).toBe("somchai@garage.local");
    expect(() => usernameToEmail("som chai")).toThrow(RangeError);
  });

  it("detects Thai characters", () => {
    expect(hasThaiCharacters("ฝ")).toBe(true);
    expect(hasThaiCharacters("somchai")).toBe(false);
  });
});
