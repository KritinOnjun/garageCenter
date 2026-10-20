"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { routing } from "@/i18n/routing";
import { safeNextPath } from "@/lib/auth/redirect";
import { usernameToEmail } from "@/lib/auth/username";
import { createClient } from "@/lib/supabase/server";
import { signInSchema, type SignInError } from "./schema";

export type SignInResult = { ok: false; error: SignInError };

export async function signIn(input: unknown): Promise<SignInResult> {
  const parsed = signInSchema.safeParse(input);
  // The form validates first, so this only happens with tampered input.
  if (!parsed.success) return { ok: false, error: "invalidCredentials" };

  const { username, password, locale, next } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: usernameToEmail(username),
    password,
  });

  if (error) {
    switch (error.code) {
      case "invalid_credentials":
        return { ok: false, error: "invalidCredentials" };
      case "user_banned":
        // Drop any old session left in this browser from before the account was
        // deactivated, so reactivating it later doesn't silently sign them back in.
        await supabase.auth.signOut({ scope: "local" });
        return { ok: false, error: "inactive" };
      case "over_request_rate_limit":
        return { ok: false, error: "rateLimited" };
      default:
        console.error("signIn failed", error.code, error.message);
        return { ok: false, error: error.status === 429 ? "rateLimited" : "unknown" };
    }
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_active")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!profile?.is_active) {
    await supabase.auth.signOut();
    return { ok: false, error: "inactive" };
  }

  redirect(safeNextPath(next, locale));
}

export async function signOut(locale: unknown): Promise<{ ok: false }> {
  const parsedLocale = z.enum(routing.locales).catch(routing.defaultLocale).parse(locale);
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) {
    console.error("signOut failed", error.code, error.message);
    return { ok: false };
  }
  redirect(`/${parsedLocale}/login`);
}
