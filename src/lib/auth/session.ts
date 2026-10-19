import "server-only";
import { getLocale } from "next-intl/server";
import { cache } from "react";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

export type UserRole = Database["public"]["Enums"]["user_role"];

export type CurrentUser = {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
};

/**
 * The signed-in, active user, or null. Verifies the JWT (getClaims) and that the
 * profile is active. Deduplicated per request with React `cache`.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data) return null;

  const userId = data.claims.sub;
  const { data: profile } = await supabase
    .from("profiles")
    .select("username, display_name, role, is_active")
    .eq("id", userId)
    .maybeSingle();

  if (!profile?.is_active) return null;

  return {
    id: userId,
    username: profile.username,
    displayName: profile.display_name,
    role: profile.role,
  };
});

/** For Server Components: the current user, or a redirect to the login page. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    return redirect({ href: "/login", locale: await getLocale() });
  }
  return user;
}

/** For owner-only Server Components: non-owners are sent to the dashboard. */
export async function requireOwner(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "owner") {
    return redirect({ href: "/", locale: await getLocale() });
  }
  return user;
}
