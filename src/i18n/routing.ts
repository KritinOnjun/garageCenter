import { defineRouting } from "next-intl/routing";

export const LOCALE_COOKIE = "NEXT_LOCALE";

export const routing = defineRouting({
  locales: ["th", "en"],
  defaultLocale: "th",
  localePrefix: "always",
  // Never guess from the browser language: a first visit is always Thai.
  // Unprefixed URLs are redirected in src/proxy.ts using the remembered cookie.
  localeDetection: false,
  localeCookie: { name: LOCALE_COOKIE, maxAge: 60 * 60 * 24 * 365 },
  alternateLinks: false,
});

export type AppLocale = (typeof routing.locales)[number];
