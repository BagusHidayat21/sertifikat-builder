// Next.js 16 "proxy" (formerly middleware). Runs before routing, so keep it cheap.
//
// It does two things:
// 1. redirects old /c/{xid} links to /c/redirect/{xid};
// 2. refreshes the Supabase session cookies (ADR 0007), so Server Components, which cannot write
//    cookies, always receive a valid access token.
//
// It is NOT an authorization layer: pages check the user in the DAL (src/lib/auth/session.ts),
// API routes in their guards, and the database in RLS (see docs/SECURITY.md).
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

const SESSION_COOKIE_PATTERN = /^sb-.+-auth-token(?:\.\d+)?$/;
const AUTH_REFRESH_TIMEOUT_MS = 4000;

export function hasSupabaseSessionCookie(cookies: ReadonlyArray<{ name: string }>): boolean {
  return cookies.some(({ name }) => SESSION_COOKIE_PATTERN.test(name));
}

const PUBLIC_AUTH_PATHS = new Set(["/login", "/register", "/forgot-password"]);

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (/^\/c\/[^/]+$/.test(pathname)) {
    const id = pathname.replace("/c/", "");
    return NextResponse.redirect(new URL(`/c/redirect/${id}`, request.url));
  }

  // Unauthenticated auth forms do not read the session on the server; skip token refresh so
  // expired cookies never stall /masuk behind a 4s auth round-trip.
  if (PUBLIC_AUTH_PATHS.has(pathname)) {
    return NextResponse.next({ request });
  }

  return refreshSession(request);
}

/** Supabase's documented pattern: read the cookies, let the client refresh, copy them back. */
async function refreshSession(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  // Visitors without a session cookie (or with only a PKCE verifier cookie) need no round trip.
  if (!url || !anonKey || !hasSupabaseSessionCookie(request.cookies.getAll())) {
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      encode: "tokens-only",
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        if (headers) {
          for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
        }
      },
    },
  });

  // Validates the token and refreshes it when it is about to expire. Never let an Auth outage,
  // timeout, or malformed cookie crash the proxy into a 502 Bad Gateway.
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      supabase.auth.getClaims(),
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, AUTH_REFRESH_TIMEOUT_MS);
      }),
    ]);
  } catch (err) {
    console.error("Proxy session refresh failed:", err);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }

  return response;
}

export const config = {
  matcher: [
    // Everything except API routes, Next internals and static files.
    "/((?!api|_next/static|_next/image|favicon.ico|sw.js|offline.html|robots.txt|sitemap.xml|manifest.webmanifest|.*\\.(?:png|jpg|jpeg|svg|webp|ico|woff2?|css|js|json|txt|xml|map)$).*)",
  ],
};
