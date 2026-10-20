import { z } from "zod";
import { usernameSchema } from "@/features/auth/schema";
import { normalizeThaiDigits } from "@/lib/normalize";
import { optionalText, requiredText } from "@/lib/schema-helpers";
import { vmsg } from "@/lib/validation";
import { isValidThaiTaxId } from "@/lib/validators";

export const ROLES = ["owner", "staff"] as const;

export const shopSchema = z.object({
  shop_name: requiredText(200),
  shop_name_en: optionalText(200),
  address: optionalText(1000),
  phone: optionalText(100),
  tax_id: z
    .string()
    .trim()
    .refine((value) => value === "" || isValidThaiTaxId(value), { error: vmsg("taxId") })
    .transform((value) => (value === "" ? null : normalizeThaiDigits(value).replace(/\D/g, ""))),
});

export type ShopInput = z.input<typeof shopSchema>;
export type ShopValues = z.output<typeof shopSchema>;

// Supabase Auth hashes at most 72 bytes of a password.
const password = z
  .string()
  .min(8, { error: vmsg("password") })
  .max(72, { error: vmsg("tooLong", { max: 72 }) });

export const createUserSchema = z.object({
  username: usernameSchema,
  display_name: requiredText(100),
  password,
  role: z.enum(ROLES),
});

export type CreateUserInput = z.input<typeof createUserSchema>;
export type CreateUserValues = z.output<typeof createUserSchema>;

export const updateUserSchema = z.object({
  user_id: z.string().uuid(),
  display_name: requiredText(100),
  role: z.enum(ROLES),
});

export type UpdateUserInput = z.input<typeof updateUserSchema>;
export type UpdateUserValues = z.output<typeof updateUserSchema>;

export const setPasswordSchema = z.object({ user_id: z.string().uuid(), password });

export type SetPasswordInput = z.input<typeof setPasswordSchema>;

export const setActiveSchema = z.object({ user_id: z.string().uuid(), active: z.boolean() });
