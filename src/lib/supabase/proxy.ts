import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { NextRequest, NextResponse } from "next/server";
import { publicEnv } from "@/lib/env";

type PendingCookie = { name: string; value: string; options: CookieOptions };

/**
 * Validates the session cookie and refreshes it if it is about to expire.
 *
 * Refreshed tokens are written to the *request* cookies (so Server Components
 * rendered for this request see them) and must be copied onto whichever
 * response the proxy returns with `applyTo()`.
 */
export async function refreshSession(request: NextRequest) {
  const pendingCookies: PendingCookie[] = [];
  let pendingHeaders: Record<string, string> = {};

  const supabase = createServerClient(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) {
            if (value) request.cookies.set(name, value);
            else request.cookies.delete(name);
          }
          pendingCookies.push(...cookiesToSet);
          pendingHeaders = headers;
        },
      },
    },
  );

  // getClaims() verifies the JWT signature; never trust getSession() on the server.
  const { data, error } = await supabase.auth.getClaims();

  return {
    isSignedIn: !error && Boolean(data?.claims.sub),
    applyTo<T extends NextResponse>(response: T): T {
      for (const { name, value, options } of pendingCookies) {
        response.cookies.set(name, value, options);
      }
      for (const [key, value] of Object.entries(pendingHeaders)) {
        response.headers.set(key, value);
      }
      return response;
    },
  };
}
