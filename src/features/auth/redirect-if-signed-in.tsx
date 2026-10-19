import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/session";

/**
 * Sends an already signed-in, active user from the login page to the dashboard.
 * (A signed-in but deactivated user stays here, so there is no redirect loop.)
 */
export async function RedirectIfSignedIn() {
  if (await getCurrentUser()) {
    redirect({ href: "/", locale: await getLocale() });
  }
  return null;
}
