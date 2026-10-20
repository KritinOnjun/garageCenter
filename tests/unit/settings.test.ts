import { describe, expect, it } from "vitest";
import {
  createUserSchema,
  setActiveSchema,
  setPasswordSchema,
  shopSchema,
  updateUserSchema,
} from "@/features/settings/schema";
import { mapDbError } from "@/lib/db-errors";
import { fieldErrorsFrom } from "@/lib/validation";

const USER_ID = "8b1e7a52-3c1f-4d47-9a0e-2f6b7c1d9e10";

describe("shopSchema", () => {
  it("trims, turns blanks into null and keeps tax IDs as digits", () => {
    expect(
      shopSchema.parse({
        shop_name: "  อู่ช่างเอก ",
        shop_name_en: "",
        address: "",
        phone: "081-234-5678",
        tax_id: "0-1055-48012-34-6",
      }),
    ).toEqual({
      shop_name: "อู่ช่างเอก",
      shop_name_en: null,
      address: null,
      phone: "081-234-5678",
      tax_id: "0105548012346",
    });
  });

  it("requires a name and a valid tax ID", () => {
    const result = shopSchema.safeParse({
      shop_name: " ",
      shop_name_en: "",
      address: "",
      phone: "",
      tax_id: "1234567890123",
    });
    expect(result.success).toBe(false);
    expect(fieldErrorsFrom(result.error!)).toEqual({ shop_name: "required", tax_id: "taxId" });
  });
});

describe("createUserSchema", () => {
  const valid = {
    username: "Somchai.K",
    display_name: "สมชาย",
    password: "12345678",
    role: "staff" as const,
  };

  it("lower-cases the username", () => {
    expect(createUserSchema.parse(valid)).toMatchObject({ username: "somchai.k", role: "staff" });
  });

  it("rejects short passwords, Thai usernames and unknown roles", () => {
    const result = createUserSchema.safeParse({
      ...valid,
      username: "สมชาย",
      password: "1234567",
      role: "admin",
    });
    expect(result.success).toBe(false);
    const errors = fieldErrorsFrom(result.error!);
    expect(errors.password).toBe("password");
    expect(errors.username).toBeDefined();
    expect(errors.role).toBeDefined();
  });

  it("caps passwords at 72 characters (bcrypt limit)", () => {
    expect(createUserSchema.safeParse({ ...valid, password: "x".repeat(72) }).success).toBe(true);
    expect(createUserSchema.safeParse({ ...valid, password: "x".repeat(73) }).success).toBe(false);
  });
});

describe("user update schemas", () => {
  it("need a user id", () => {
    expect(
      updateUserSchema.safeParse({ user_id: "nope", display_name: "A", role: "owner" }).success,
    ).toBe(false);
    expect(
      updateUserSchema.safeParse({ user_id: USER_ID, display_name: "A", role: "owner" }).success,
    ).toBe(true);
    expect(setPasswordSchema.safeParse({ user_id: USER_ID, password: "short" }).success).toBe(
      false,
    );
    expect(setActiveSchema.parse({ user_id: USER_ID, active: false })).toEqual({
      user_id: USER_ID,
      active: false,
    });
  });
});

describe("last owner guard", () => {
  it("maps the trigger error", () => {
    expect(mapDbError({ code: "P0001", message: "last_owner" })).toEqual({ error: "lastOwner" });
  });
});
