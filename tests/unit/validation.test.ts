import { expect, it } from "vitest";
import { loginSchema } from "@/features/auth/schema";
import { parseVmsg, vmsg } from "@/lib/validation";

it("encodes validation keys with values", () => {
  expect(parseVmsg(vmsg("required"))).toEqual({ key: "required" });
  expect(parseVmsg(vmsg("tooLong", { max: 254 }))).toEqual({
    key: "tooLong",
    values: { max: 254 },
  });
});

it("login schema emits translation keys and normalizes email", () => {
  const empty = loginSchema.safeParse({ email: "", password: "" });
  expect(empty.success).toBe(false);
  expect(empty.error?.issues.map((issue) => [issue.path[0], issue.message])).toEqual([
    ["email", "required"],
    ["password", "required"],
  ]);

  const bad = loginSchema.safeParse({ email: "not-an-email", password: "x" });
  expect(bad.error?.issues[0]?.message).toBe("email");

  expect(loginSchema.parse({ email: "  Owner@Garage.TH ", password: "x" }).email).toBe(
    "owner@garage.th",
  );
});
