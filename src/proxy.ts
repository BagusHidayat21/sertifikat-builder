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

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (/^\/c\/[^/]+$/.test(pathname)) {
    const id = pathname.replace("/c/", "");
    return NextResponse.redirect(new URL(`/c/redirect/${id}`, request.url));
  }

  return refreshSession(request);
}

/** Supabase's documented pattern: read the cookies, let the client refresh, copy them back. */
async function refreshSession(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  // Visitors without a session cookie need no round trip to Supabase.
  const hasSession = request.cookies.getAll().some(({ name }) => name.startsWith("sb-"));
  if (!url || !anonKey || !hasSession) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      },
    },
  });

  // Validates the token and refreshes it when it is about to expire. The result is not used
  // to allow or deny anything here.
  await supabase.auth.getClaims();
  return response;
}

export const config = {
  matcher: [
    // Everything except API routes, Next internals and static files.
    "/((?!api|_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|.*\\.(?:png|jpg|jpeg|svg|webp|ico|woff2?)$).*)",
  ],
};
