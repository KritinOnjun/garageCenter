import { z } from "zod";
import { normalizeThaiDigits } from "@/lib/normalize";
import { optionalPhone, optionalText, requiredPhone, requiredText } from "@/lib/schema-helpers";
import { vmsg } from "@/lib/validation";
import { isValidThaiTaxId } from "@/lib/validators";

const taxId = z
  .string()
  .trim()
  .refine((value) => value === "" || isValidThaiTaxId(value), { error: vmsg("taxId") })
  .transform((value) => (value === "" ? null : normalizeThaiDigits(value).replace(/\D/g, "")));

export const customerSchema = z.object({
  full_name: requiredText(200),
  phone_1: requiredPhone,
  phone_2: optionalPhone,
  address: optionalText(1000),
  tax_id: taxId,
  tax_branch: optionalText(100),
  note: optionalText(2000),
});

export type CustomerInput = z.input<typeof customerSchema>;
export type CustomerValues = z.output<typeof customerSchema>;

export const emptyCustomer: CustomerInput = {
  full_name: "",
  phone_1: "",
  phone_2: "",
  address: "",
  tax_id: "",
  tax_branch: "",
  note: "",
};
