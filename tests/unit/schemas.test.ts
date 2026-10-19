import { describe, expect, it } from "vitest";
import { customerSchema, emptyCustomer } from "@/features/customers/schema";
import { emptyVehicle, newVehicleSchema, vehicleSchema } from "@/features/vehicles/schema";
import { mapDbError } from "@/lib/db-errors";
import { isUuid, pageCount, pageRange, parsePage, parseQuery } from "@/lib/pagination";
import { isValidPhone } from "@/lib/schema-helpers";
import { fieldErrorsFrom } from "@/lib/validation";

describe("isValidPhone", () => {
  it.each([
    "081-234-5678",
    "0812345678",
    "02-123-4567",
    "+66 81 234 5678",
    "๐๘๑๒๓๔๕๖๗๘",
    "+44 20 7946 0958",
  ])("accepts %j", (phone) => expect(isValidPhone(phone)).toBe(true));
  it.each(["", "081-234", "08123456789", "abc", "12345"])("rejects %j", (phone) =>
    expect(isValidPhone(phone)).toBe(false),
  );
});

describe("customerSchema", () => {
  it("turns blanks into null and keeps tax IDs as digits", () => {
    const result = customerSchema.parse({
      ...emptyCustomer,
      full_name: "  บริษัท ทดสอบ จำกัด ",
      phone_1: "02-123-4567",
      tax_id: "0-1055-48012-34-6",
    });
    expect(result).toMatchObject({
      full_name: "บริษัท ทดสอบ จำกัด",
      phone_2: null,
      address: null,
      tax_id: "0105548012346",
    });
  });

  it("reports translation keys per field", () => {
    const result = customerSchema.safeParse({
      ...emptyCustomer,
      phone_1: "123",
      tax_id: "0105548012345",
    });
    expect(result.success).toBe(false);
    expect(fieldErrorsFrom(result.error!)).toEqual({
      full_name: "required",
      phone_1: "phone",
      tax_id: "taxId",
    });
  });
});

describe("vehicleSchema", () => {
  const base = { ...emptyVehicle, brand: "Toyota", model: "Vios", plate_number: "1กข 1234" };

  it("converts a Buddhist Era year and normalizes the VIN", () => {
    const result = vehicleSchema.parse({ ...base, year: "2562", vin: " mr0 abc-12345 " });
    expect(result.year).toBe(2019);
    expect(result.vin).toBe("MR0ABC12345");
  });

  it("rejects impossible years with the allowed range", () => {
    const result = vehicleSchema.safeParse({ ...base, year: "1900" });
    expect(result.error?.issues[0]?.message).toMatch(/^year\|\{"min":1950,"max":\d{4}\}$/);
  });

  it("requires plate number and province unless there is no plate", () => {
    const result = vehicleSchema.safeParse({ ...base, plate_number: "", plate_province: "" });
    expect(fieldErrorsFrom(result.error!)).toEqual({
      plate_number: "required",
      plate_province: "chooseProvince",
    });

    const noPlate = vehicleSchema.parse({ ...base, plate_type: "none", plate_number: "ignored" });
    expect(noPlate).toMatchObject({ plate_number: null, plate_province: null });
  });

  it("rejects a VIN with symbols", () => {
    expect(vehicleSchema.safeParse({ ...base, vin: "MR0-AB#12" }).error?.issues[0]?.message).toBe(
      "vin",
    );
  });
});

describe("newVehicleSchema", () => {
  it("needs an owner", () => {
    const result = newVehicleSchema.safeParse({
      vehicle: { ...emptyVehicle, brand: "Honda", model: "City", plate_number: "1กก 1" },
      owner: { mode: "existing", customer_id: "" },
    });
    expect(fieldErrorsFrom(result.error!)).toEqual({ "owner.customer_id": "chooseOwner" });
  });

  it("validates a new owner's fields with their full path", () => {
    const result = newVehicleSchema.safeParse({
      vehicle: { ...emptyVehicle, brand: "Honda", model: "City", plate_number: "1กก 1" },
      owner: { mode: "new", customer: { ...emptyCustomer, full_name: "ใหม่" } },
    });
    expect(fieldErrorsFrom(result.error!)).toEqual({ "owner.customer.phone_1": "required" });
  });
});

describe("mapDbError", () => {
  it("maps unique violations to field errors", () => {
    expect(
      mapDbError({
        code: "23505",
        message: 'duplicate key value violates unique constraint "vehicles_plate_unique"',
      }),
    ).toEqual({ error: "invalid", fieldErrors: { plate_number: "duplicatePlate" } });
    expect(
      mapDbError({
        code: "23505",
        message: 'duplicate key value violates unique constraint "vehicles_vin_unique"',
      }),
    ).toEqual({ error: "invalid", fieldErrors: { vin: "duplicateVin" } });
  });

  it("maps trigger messages and privileges", () => {
    expect(mapDbError({ code: "P0001", message: "customer_has_vehicles" })).toEqual({
      error: "hasVehicles",
    });
    expect(mapDbError({ code: "42501", message: "permission denied" })).toEqual({
      error: "session",
    });
    expect(mapDbError({ code: "XX000", message: "boom" })).toEqual({ error: "unknown" });
  });
});

describe("pagination helpers", () => {
  it("parses page and query params defensively", () => {
    expect(parsePage("3")).toBe(3);
    expect(parsePage(["2", "9"])).toBe(2);
    expect(parsePage("0")).toBe(1);
    expect(parsePage("abc")).toBe(1);
    expect(parsePage(undefined)).toBe(1);
    expect(parseQuery("  สมชาย  ")).toBe("สมชาย");
    expect(parseQuery("x".repeat(500))).toHaveLength(100);
  });

  it("computes ranges and page counts", () => {
    expect(pageRange(1)).toEqual({ from: 0, to: 24 });
    expect(pageRange(3)).toEqual({ from: 50, to: 74 });
    expect(pageCount(0)).toBe(1);
    expect(pageCount(51)).toBe(3);
  });

  it("checks UUIDs", () => {
    expect(isUuid("00000000-0000-4000-8000-000000000001")).toBe(true);
    expect(isUuid("not-a-uuid")).toBe(false);
  });
});

describe("server re-validation", () => {
  // Forms send their raw input to Server Actions, which parse it again with the same schema.
  it("accepts the raw form input twice (client, then server)", () => {
    const input = { ...emptyCustomer, full_name: "ลูกค้า", phone_1: "0912345678" };
    expect(customerSchema.safeParse(input).success).toBe(true);
    expect(customerSchema.safeParse(structuredClone(input)).success).toBe(true);
  });

  it("would reject the transformed output (why forms must not send it)", () => {
    const output = customerSchema.parse({
      ...emptyCustomer,
      full_name: "ลูกค้า",
      phone_1: "0912345678",
    });
    expect(customerSchema.safeParse(output).success).toBe(false);
  });
});
