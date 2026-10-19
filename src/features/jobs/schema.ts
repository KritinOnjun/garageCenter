import { z } from "zod";
import { normalizeThaiDigits } from "@/lib/normalize";
import { optionalText, requiredText } from "@/lib/schema-helpers";
import { DOC_TYPES, MAX_UPLOAD_BYTES } from "@/lib/uploads/files";
import { vmsg } from "@/lib/validation";
import { hundredthsToDecimal, toHundredths } from "./totals";

export const JOB_STATUSES = [
  "received",
  "inspecting",
  "waiting_parts",
  "in_progress",
  "completed",
  "delivered",
  "cancelled",
] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

/** Statuses of a car that is still in the shop. */
export const OPEN_STATUSES: readonly JobStatus[] = [
  "received",
  "inspecting",
  "waiting_parts",
  "in_progress",
  "completed",
];

export const ITEM_TYPES = ["part", "labor", "other"] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

const MAX_MILEAGE = 9_999_999;

function parseMileage(text: string): number | null {
  const cleaned = normalizeThaiDigits(text).replace(/[,\s]/g, "");
  if (!/^\d{1,7}$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return value <= MAX_MILEAGE ? value : null;
}

/** "123,456" (Thai digits allowed) → 123456. */
const mileage = z.string().transform((value, ctx) => {
  const parsed = parseMileage(value);
  if (parsed === null) {
    ctx.addIssue({
      code: "custom",
      message: value.trim() === "" ? vmsg("required") : vmsg("mileage"),
    });
    return z.NEVER;
  }
  return parsed;
});

const optionalMileage = z.string().transform((value, ctx) => {
  if (value.trim() === "") return null;
  const parsed = parseMileage(value);
  if (parsed === null || parsed === 0) {
    ctx.addIssue({ code: "custom", message: vmsg("mileage") });
    return z.NEVER;
  }
  return parsed;
});

/** "YYYY-MM-DD" from <input type="date"> (or blank → null). */
const optionalDate = z.string().transform((value, ctx) => {
  if (value === "") return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    ctx.addIssue({ code: "custom", message: vmsg("date") });
    return z.NEVER;
  }
  return value;
});

export { parseMileage };

export const intakeSchema = z.object({
  vehicle_id: z.string().uuid({ error: vmsg("chooseVehicle") }),
  mileage_in: mileage,
  customer_complaint: optionalText(5000),
});

export type IntakeInput = z.input<typeof intakeSchema>;
export type IntakeValues = z.output<typeof intakeSchema>;

export const jobDetailsSchema = z.object({
  mileage_in: mileage,
  customer_complaint: optionalText(5000),
  inspection_report: optionalText(10000),
  next_service_date: optionalDate,
  next_service_mileage: optionalMileage,
});

export type JobDetailsInput = z.input<typeof jobDetailsSchema>;
export type JobDetailsValues = z.output<typeof jobDetailsSchema>;

export const jobStatusSchema = z.object({
  job_id: z.string().uuid(),
  status: z.enum(JOB_STATUSES),
});

const quantity = z.string().transform((value, ctx) => {
  const parsed = toHundredths(value);
  if (parsed === null || parsed === 0) {
    ctx.addIssue({ code: "custom", message: vmsg("quantity") });
    return z.NEVER;
  }
  return hundredthsToDecimal(parsed);
});

const unitPrice = z.string().transform((value, ctx) => {
  const parsed = toHundredths(value === "" ? "0" : value);
  if (parsed === null) {
    ctx.addIssue({ code: "custom", message: vmsg("price") });
    return z.NEVER;
  }
  return hundredthsToDecimal(parsed);
});

export const jobItemSchema = z.object({
  /** Existing row id; blank for a new row. */
  id: z.union([z.string().uuid(), z.literal("")]),
  type: z.enum(ITEM_TYPES),
  description: requiredText(500),
  quantity,
  unit_price: unitPrice,
});

export const jobItemsSchema = z.object({
  items: z.array(jobItemSchema).max(200),
});

export type JobItemsInput = z.input<typeof jobItemsSchema>;
export type JobItemsValues = z.output<typeof jobItemsSchema>;

export const documentSchema = z.object({
  job_id: z.string().uuid(),
  doc_type: z.enum(DOC_TYPES),
  storage_path: z
    .string()
    .regex(
      /^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[a-z_]+\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg)$/,
    ),
  file_name: requiredText(255),
  mime_type: z.enum(["application/pdf", "image/jpeg"]),
  size_bytes: z.number().int().min(1).max(MAX_UPLOAD_BYTES),
});

export type DocumentInput = z.input<typeof documentSchema>;
