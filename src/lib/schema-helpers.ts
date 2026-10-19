import { z } from "zod";
import { normalizePhone } from "./normalize";
import { vmsg } from "./validation";

// Building blocks for form schemas shared by client and server. Inputs are the
// raw form strings; outputs are what the database expects (blank → null).

export function requiredText(max: number) {
  return z
    .string()
    .trim()
    .min(1, { error: vmsg("required") })
    .max(max, { error: vmsg("tooLong", { max }) });
}

export function optionalText(max: number) {
  return z
    .string()
    .trim()
    .max(max, { error: vmsg("tooLong", { max }) })
    .transform((value) => (value === "" ? null : value));
}

/** Thai numbers: 9–10 digits starting with 0 (after +66 → 0); others 6–15 digits. */
export function isValidPhone(text: string): boolean {
  const digits = normalizePhone(text);
  if (!digits) return false;
  return digits.startsWith("0")
    ? digits.length >= 9 && digits.length <= 10
    : digits.length >= 6 && digits.length <= 15;
}

export const requiredPhone = requiredText(30).refine(isValidPhone, { error: vmsg("phone") });

export const optionalPhone = z
  .string()
  .trim()
  .refine((value) => value === "" || isValidPhone(value), { error: vmsg("phone") })
  .transform((value) => (value === "" ? null : value));
