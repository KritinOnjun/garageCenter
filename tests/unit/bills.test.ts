import { afterEach, describe, expect, it, vi } from "vitest";
import { dateToTimestamp, paymentSchema, recordBillSchema } from "@/features/bills/schema";
import { mapDbError } from "@/lib/db-errors";
import { fieldErrorsFrom } from "@/lib/validation";

const JOB = "00000000-0000-4000-8000-000000000001";

afterEach(() => vi.useRealTimers());

describe("recordBillSchema", () => {
  const base = {
    job_id: JOB,
    total: "1,100",
    paper_number: " 9/123 ",
    issued_on: "",
    note: "",
    paid_now: false,
    method: "cash",
  };

  it("keeps the amount as written, as a decimal string", () => {
    expect(recordBillSchema.parse(base)).toMatchObject({
      total: "1100.00",
      paper_number: "9/123",
      issued_on: null,
    });
    expect(recordBillSchema.parse({ ...base, total: "๐" }).total).toBe("0.00"); // a free job is allowed
  });

  it("rejects bad amounts and future dates", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-20T05:00:00Z")); // 12:00 in Bangkok
    const result = recordBillSchema.safeParse({
      ...base,
      total: "12.345",
      issued_on: "2026-10-21",
    });
    expect(fieldErrorsFrom(result.error!)).toEqual({ total: "amount", issued_on: "dateFuture" });
    expect(recordBillSchema.safeParse({ ...base, issued_on: "2026-10-20" }).success).toBe(true);
  });
});

describe("paymentSchema", () => {
  it("needs a positive amount", () => {
    const result = paymentSchema.safeParse({
      invoice_id: JOB,
      amount: "0",
      method: "cash",
      paid_on: "",
      note: "",
    });
    expect(fieldErrorsFrom(result.error!)).toEqual({ amount: "positiveAmount" });
  });
});

describe("dateToTimestamp", () => {
  it("today keeps the current time; other days are noon in Bangkok", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-20T03:15:00Z"));
    expect(dateToTimestamp(null)).toBe("2026-10-20T03:15:00.000Z");
    expect(dateToTimestamp("2026-10-20")).toBe("2026-10-20T03:15:00.000Z");
    expect(dateToTimestamp("2026-10-18")).toBe("2026-10-18T05:00:00.000Z");
  });
});

it("maps bill errors from the database", () => {
  expect(mapDbError({ code: "P0001", message: "payment_exceeds_balance" })).toEqual({
    error: "exceedsBalance",
    fieldErrors: { amount: "invalid" },
  });
  expect(mapDbError({ code: "22023", message: "bill_total_invalid" })).toEqual({
    error: "invalid",
    fieldErrors: { total: "amount" },
  });
  expect(mapDbError({ code: "42501", message: "not_allowed" })).toEqual({ error: "notAllowed" });
  expect(mapDbError({ code: "P0001", message: "job_already_invoiced" })).toEqual({
    error: "alreadyBilled",
  });
});
