import { hasLocale } from "next-intl";
import { routing, type AppLocale } from "@/i18n/routing";

/** Where to send a user after sign-in. Only same-site, locale-prefixed paths are allowed (no open redirects). */
export function safeNextPath(next: string | null | undefined, locale: AppLocale): string {
  const fallback = `/${locale}`;
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return fallback;
  }
  let url: URL;
  try {
    url = new URL(next, "http://internal.invalid");
  } catch {
    return fallback;
  }
  if (url.origin !== "http://internal.invalid") return fallback;

  const [, first] = url.pathname.split("/");
  if (!hasLocale(routing.locales, first)) return fallback;
  if (url.pathname === `/${first}/login` || url.pathname.startsWith(`/${first}/login/`)) {
    return fallback;
  }
  // Keep the user's chosen language for the destination.
  const rest = url.pathname.slice(first.length + 1);
  return `/${locale}${rest}${url.search}`;
}
