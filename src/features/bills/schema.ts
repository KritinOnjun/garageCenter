import { z } from "zod";
import { hundredthsToDecimal, toHundredths } from "@/features/jobs/totals";
import { bangkokIsoDate } from "@/lib/format/date";
import { optionalText, requiredText } from "@/lib/schema-helpers";
import { vmsg } from "@/lib/validation";

export const PAYMENT_METHODS = ["cash", "transfer", "promptpay", "card", "other"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** Baht amount typed as text ("1,250.50", Thai digits OK) → decimal string. */
function amount({ positive }: { positive: boolean }) {
  return z.string().transform((value, ctx) => {
    const parsed = toHundredths(value);
    if (parsed === null) {
      ctx.addIssue({
        code: "custom",
        message: value.trim() === "" ? vmsg("required") : vmsg("amount"),
      });
      return z.NEVER;
    }
    if (positive && parsed === 0) {
      ctx.addIssue({ code: "custom", message: vmsg("positiveAmount") });
      return z.NEVER;
    }
    return hundredthsToDecimal(parsed);
  });
}

/** "YYYY-MM-DD" not after today (Bangkok); blank → null (= today). */
const pastOrTodayDate = z.string().transform((value, ctx) => {
  if (value === "") return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(date.getTime())) {
    ctx.addIssue({ code: "custom", message: vmsg("date") });
    return z.NEVER;
  }
  if (value > bangkokIsoDate()) {
    ctx.addIssue({ code: "custom", message: vmsg("dateFuture") });
    return z.NEVER;
  }
  return value;
});

export const recordBillSchema = z.object({
  job_id: z.string().uuid(),
  total: amount({ positive: false }),
  paper_number: optionalText(50),
  issued_on: pastOrTodayDate,
  note: optionalText(1000),
  paid_now: z.boolean(),
  method: z.enum(PAYMENT_METHODS),
});

export type RecordBillInput = z.input<typeof recordBillSchema>;
export type RecordBillValues = z.output<typeof recordBillSchema>;

export const paymentSchema = z.object({
  invoice_id: z.string().uuid(),
  amount: amount({ positive: true }),
  method: z.enum(PAYMENT_METHODS),
  paid_on: pastOrTodayDate,
  note: optionalText(500),
});

export type PaymentInput = z.input<typeof paymentSchema>;
export type PaymentValues = z.output<typeof paymentSchema>;

export const voidBillSchema = z.object({
  invoice_id: z.string().uuid(),
  reason: requiredText(500),
});

/** A paid/payment date as a timestamp: today keeps the current time, other days 12:00 Bangkok. */
export function dateToTimestamp(day: string | null): string {
  if (!day || day === bangkokIsoDate()) return new Date().toISOString();
  return new Date(`${day}T12:00:00+07:00`).toISOString();
}
