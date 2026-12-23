import type { Route } from "next";
import type { Role } from "./types";

/** Roles that work in the dashboard (the header shows "Open dashboard" for them). */
const DASHBOARD_ROLES = new Set<Role>(["owner", "manager", "staff"]);

/** Query parameter that carries the page to return to after signing in. */
export const NEXT_PARAM = "next";

/**
 * Returns `raw` only when it is a path on this site ("/tenants", "/invite/abc?x=1").
 * Anything else (full URLs, "//evil.com", "/\\evil.com", empty) gives null, so a link like
 * /masuk?next=https://evil.com cannot send people to another site after they sign in.
 */
export function safeNextPath(raw: string | null | undefined): Route | null {
  if (!raw || !raw.startsWith("/")) return null;
  if (raw.startsWith("//") || raw.startsWith("/\\")) return null;
  // Control characters (tabs, new lines) are dropped by browsers and can turn "/\t/evil" into "//evil".
  if ([...raw].some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) return null;
  // The path was checked above; typed routes cannot know a runtime string.
  return raw as Route;
}

/**
 * Where a signed-in person goes: the page they came from, or /dashboard, which opens their
 * organization (or explains how to get one).
 */
export function destinationAfterSignIn(next: string | null | undefined): Route {
  return safeNextPath(next) ?? "/dashboard";
}

/** True for roles that use the dashboard (header shows "Open dashboard" instead of "Profile"). */
export function isDashboardRole(role: Role): boolean {
  return DASHBOARD_ROLES.has(role);
}

/** "/login?next=/invite/abc": a link to an auth page that returns to `next` afterwards. */
export function authHref(page: "/login" | "/register", next?: string | null): Route {
  const safe = safeNextPath(next);
  return (safe ? `${page}?${NEXT_PARAM}=${encodeURIComponent(safe)}` : page) as Route;
}
