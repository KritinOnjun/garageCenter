import { z } from "zod";
import { routing } from "@/i18n/routing";
import { hasThaiCharacters, USERNAME_MAX_LENGTH, USERNAME_PATTERN } from "@/lib/auth/username";
import { vmsg } from "@/lib/validation";

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, { error: vmsg("required"), abort: true })
  .max(USERNAME_MAX_LENGTH, { error: vmsg("tooLong", { max: USERNAME_MAX_LENGTH }), abort: true })
  .refine((value) => !hasThaiCharacters(value), {
    error: vmsg("usernameThaiKeyboard"),
    abort: true,
  })
  .regex(USERNAME_PATTERN, { error: vmsg("username") });

export const loginSchema = z.object({
  username: usernameSchema,
  password: z
    .string()
    .min(1, { error: vmsg("required") })
    .max(128, { error: vmsg("tooLong", { max: 128 }) }),
});

export type LoginInput = z.input<typeof loginSchema>;
export type LoginValues = z.output<typeof loginSchema>;

/** What the login form sends to the `signIn` Server Action. */
export const signInSchema = loginSchema.extend({
  locale: z.enum(routing.locales),
  next: z.string().max(2048).optional(),
});

export type SignInError = "invalidCredentials" | "inactive" | "rateLimited" | "unknown";
