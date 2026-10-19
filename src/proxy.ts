import { hasLocale } from "next-intl";
import createIntlMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { LOCALE_COOKIE, routing } from "@/i18n/routing";
import { refreshSession } from "@/lib/supabase/proxy";

const handleI18nRouting = createIntlMiddleware(routing);

/** Paths (after the locale) reachable without signing in. */
const PUBLIC_PATHS = ["/login"];

function isPublicPath(path: string) {
  return PUBLIC_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
}

// Proxy only redirects early for convenience. Real protection is the
// auth check in pages/Server Actions plus Row Level Security in the database.
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const [, firstSegment = "", ...rest] = pathname.split("/");

  // 1. No locale in the URL → use the remembered language (cookie) or Thai.
  if (!hasLocale(routing.locales, firstSegment)) {
    const remembered = request.cookies.get(LOCALE_COOKIE)?.value;
    const locale = hasLocale(routing.locales, remembered) ? remembered : routing.defaultLocale;
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(url);
  }

  const locale = firstSegment;
  const path = `/${rest.join("/")}`;

  // 2. Refresh the Supabase session (must run before rendering).
  const session = await refreshSession(request);

  // 3. Not signed in → login page, remembering where the user was going.
  if (!session.isSignedIn && !isPublicPath(path)) {
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}/login`;
    url.search = "";
    if (path !== "/") url.searchParams.set("next", `${pathname}${search}`);
    return session.applyTo(NextResponse.redirect(url));
  }

  return session.applyTo(handleI18nRouting(request));
}

export const config = {
  // Everything except Next internals, API routes and files with an extension.
  matcher: ["/((?!_next|_vercel|api|.*\\..*).*)"],
};
