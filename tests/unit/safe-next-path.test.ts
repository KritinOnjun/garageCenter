import { describe, expect, it } from "vitest";
import { safeNextPath } from "@/lib/auth/redirect";

describe("safeNextPath", () => {
  it("keeps same-site, locale-prefixed paths and query", () => {
    expect(safeNextPath("/th/jobs?page=2", "th")).toBe("/th/jobs?page=2");
  });

  it("switches the destination to the chosen language", () => {
    expect(safeNextPath("/th/customers", "en")).toBe("/en/customers");
  });

  it.each([
    undefined,
    "",
    "https://evil.example/th",
    "//evil.example/th",
    "/\\evil.example",
    "jobs",
    "/xx/jobs",
    "/th/login",
    "/th/login?next=/th",
  ])("falls back to the dashboard for %j", (next) => {
    expect(safeNextPath(next, "th")).toBe("/th");
  });
});
