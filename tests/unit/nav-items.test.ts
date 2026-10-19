import { expect, it } from "vitest";
import { activeNavHref } from "@/components/layout/nav-items";

it("highlights the most specific nav item", () => {
  expect(activeNavHref("/")).toBe("/");
  expect(activeNavHref("/jobs")).toBe("/jobs");
  expect(activeNavHref("/jobs/123")).toBe("/jobs");
  expect(activeNavHref("/jobs/new")).toBe("/jobs/new");
  expect(activeNavHref("/vehicles/abc/edit")).toBe("/vehicles");
  expect(activeNavHref("/jobsxyz")).toBeUndefined();
});
