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

function firstErrors(input: { username: string; password: string }) {
  const result = loginSchema.safeParse(input);
  return result.error?.issues.map((issue) => [issue.path[0], issue.message]);
}

it("login schema emits translation keys", () => {
  expect(firstErrors({ username: "", password: "" })).toEqual([
    ["username", "required"],
    ["password", "required"],
  ]);
  expect(firstErrors({ username: "ab", password: "x" })).toEqual([["username", "username"]]);
  expect(firstErrors({ username: "som chai", password: "x" })).toEqual([["username", "username"]]);
});

it("tells Thai-keyboard typists to switch to English (one message, not two)", () => {
  // "somchai" typed with the Thai Kedmanee layout active.
  expect(firstErrors({ username: "หนทแ้ฟร", password: "x" })).toEqual([
    ["username", "usernameThaiKeyboard"],
  ]);
});

it("normalizes the username", () => {
  expect(loginSchema.parse({ username: "  SomChai ", password: "x" }).username).toBe("somchai");
});
