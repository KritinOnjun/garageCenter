import { z } from "zod";
import { customerSchema } from "@/features/customers/schema";
import { normalizeVin } from "@/lib/normalize";
import { optionalText, requiredText } from "@/lib/schema-helpers";
import { vmsg } from "@/lib/validation";
import { maxVehicleYear, MIN_VEHICLE_YEAR, parseVehicleYear } from "@/lib/validators";

export const PLATE_TYPES = ["normal", "red", "none"] as const;
export type PlateType = (typeof PLATE_TYPES)[number];

/** Year typed as ค.ศ. or พ.ศ. → Gregorian number (or null when blank). */
const year = z.string().transform((value, ctx) => {
  const parsed = parseVehicleYear(value);
  if (parsed === null) return null;
  const max = maxVehicleYear();
  if (Number.isNaN(parsed.year) || parsed.year < MIN_VEHICLE_YEAR || parsed.year > max) {
    ctx.addIssue({ code: "custom", message: vmsg("year", { min: MIN_VEHICLE_YEAR, max }) });
    return z.NEVER;
  }
  return parsed.year;
});

const vin = z.string().transform((value, ctx) => {
  const normalized = normalizeVin(value);
  if (normalized === null) return null;
  if (!/^[A-Z0-9]{5,30}$/.test(normalized)) {
    ctx.addIssue({ code: "custom", message: vmsg("vin") });
    return z.NEVER;
  }
  return normalized;
});

/** The vehicle's own fields (owner changes go through "transfer"). */
export const vehicleSchema = z
  .object({
    brand: requiredText(60),
    model: requiredText(100),
    year,
    color: optionalText(60),
    vin,
    plate_type: z.enum(PLATE_TYPES),
    plate_number: optionalText(20),
    plate_province: optionalText(60),
    note: optionalText(2000),
  })
  .superRefine((value, ctx) => {
    if (value.plate_type === "none") return;
    if (!value.plate_number) {
      ctx.addIssue({ code: "custom", path: ["plate_number"], message: vmsg("required") });
    }
    if (!value.plate_province) {
      ctx.addIssue({ code: "custom", path: ["plate_province"], message: vmsg("chooseProvince") });
    }
  })
  .transform((value) =>
    value.plate_type === "none" ? { ...value, plate_number: null, plate_province: null } : value,
  );

export type VehicleInput = z.input<typeof vehicleSchema>;
export type VehicleValues = z.output<typeof vehicleSchema>;

export const emptyVehicle: VehicleInput = {
  brand: "",
  model: "",
  year: "",
  color: "",
  vin: "",
  plate_type: "normal",
  plate_number: "",
  plate_province: "กรุงเทพมหานคร",
  note: "",
};

/** New vehicle: plus its owner, either an existing customer or a new one. */
export const newVehicleSchema = z.object({
  vehicle: vehicleSchema,
  owner: z.discriminatedUnion("mode", [
    z.object({
      mode: z.literal("existing"),
      customer_id: z.string().uuid({ error: vmsg("chooseOwner") }),
    }),
    z.object({ mode: z.literal("new"), customer: customerSchema }),
  ]),
});

export type NewVehicleInput = z.input<typeof newVehicleSchema>;
export type NewVehicleValues = z.output<typeof newVehicleSchema>;

export const transferSchema = z.object({
  vehicle_id: z.string().uuid(),
  customer_id: z.string().uuid({ error: vmsg("chooseOwner") }),
});
