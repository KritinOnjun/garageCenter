import { z } from "zod";
import { routing } from "@/i18n/routing";
import { vmsg } from "@/lib/validation";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, { error: vmsg("required") })
    .max(254, { error: vmsg("tooLong", { max: 254 }) })
    .pipe(z.email({ error: vmsg("email") })),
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
