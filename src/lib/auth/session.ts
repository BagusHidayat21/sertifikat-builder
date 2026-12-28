import "server-only";

import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { pickRelation } from "@/lib/supabase/relation";
import { createSessionServerClient } from "@/lib/supabase/server";
import { normalizeRole } from "@/features/auth/roles";
import {
  canPlatform,
  normalizePlatformRole,
  type PlatformCapability,
  type PlatformRole,
} from "./permissions";
import { ORG_ROLES, type Organization, type OrgRole, type Viewer } from "./session-types";

export { hasOrgRole } from "./session-types";
export type { Organization, OrgRole, Viewer } from "./session-types";
export type { PlatformCapability, PlatformRole } from "./permissions";

/**
 * Who is signed in, for Server Components and Server Actions (ADR 0007).
 *
 * Identity always comes from `auth.getUser()`, which asks the Auth server to validate the token,
 * never from `getSession()` (the cookie alone can be forged). Every function is wrapped in React
 * `cache()`, so a page, its layout and `generateMetadata` share one lookup per request.
 *
 * Layouts do not re-run on client navigation, so each page and each Server Action calls these
 * functions itself; a check in a layout alone is not enough (Next.js authentication guide).
 */

function toOrgRole(raw: unknown): OrgRole {
  return ORG_ROLES.includes(raw as OrgRole) ? (raw as OrgRole) : "staff";
}

/** The signed-in user with their profile, or null. Disabled accounts count as signed out. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const sb = await createSessionServerClient();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user?.email) return null;

  const { data: profile } = await sb
    .from("profiles")
    .select("full_name, avatar_url, role, platform_role, is_active")
    .eq("id", user.id)
    .maybeSingle();
  if (profile && profile.is_active === false) return null;

  const email = user.email.toLowerCase();
  return {
    id: user.id,
    email,
    name: (profile?.full_name as string | undefined)?.trim() || email.split("@")[0],
    avatarUrl: (profile?.avatar_url as string | null | undefined) ?? null,
    emailConfirmed: Boolean(user.email_confirmed_at),
    role: normalizeRole(profile?.role) ?? "user",
    platformRole: normalizePlatformRole(profile?.platform_role),
  };
});

export interface PlatformViewer extends Viewer {
  platformRole: PlatformRole;
}

/**
 * Signed-in internal platform staff (`/admin/**`). Signed out → `/login`; non-platform user
 * or missing capability → `notFound()` so internal admin routes are not enumerable.
 */
export const requirePlatformViewer = cache(
  async (returnTo: string, requiredCapability?: PlatformCapability): Promise<PlatformViewer> => {
    const viewer = await requireViewer(returnTo);
    if (!viewer.platformRole) notFound();
    if (requiredCapability && !canPlatform(viewer.platformRole, requiredCapability)) {
      notFound();
    }
    return viewer as PlatformViewer;
  },
);

/**
 * For platform Server Actions: returns the verified platform viewer when they hold
 * `requiredCapability`, otherwise null.
 */
export async function platformViewerForAction(
  requiredCapability?: PlatformCapability,
): Promise<PlatformViewer | null> {
  const viewer = await getViewer();
  if (!viewer?.platformRole) return null;
  if (requiredCapability && !canPlatform(viewer.platformRole, requiredCapability)) {
    return null;
  }
  return viewer as PlatformViewer;
}

/** The signed-in user, or a redirect to /masuk that comes back to `returnTo` afterwards. */
export async function requireViewer(returnTo: string): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  return viewer;
}

/** Organizations the viewer belongs to (active membership), by name. */
export const getMyOrganizations = cache(async (): Promise<Organization[]> => {
  const viewer = await getViewer();
  if (!viewer) return [];
  const sb = await createSessionServerClient();
  const { data, error } = await sb
    .from("tenant_members")
    .select("role, tenants!inner(id, slug, name, logo_url, status)")
    .eq("user_id", viewer.id)
    .eq("status", "active");
  if (error) throw new Error(`Loading organizations failed: ${error.message}`);

  const orgs: Organization[] = [];
  for (const row of data ?? []) {
    const tenant = pickRelation(row.tenants);
    if (!tenant || tenant.status !== "active" || typeof tenant.slug !== "string" || !tenant.slug) {
      continue;
    }
    orgs.push({
      id: String(tenant.id),
      slug: tenant.slug,
      name: String(tenant.name),
      logoUrl: typeof tenant.logo_url === "string" ? tenant.logo_url : null,
      role: toOrgRole(row.role),
    });
  }
  return orgs.sort((a, b) => a.name.localeCompare(b.name, "id"));
});

/**
 * The organization at /org/[slug] with the viewer's role in it. Signed out → /masuk; not a member
 * (or no such organization) → 404, so the URL does not reveal which organizations exist.
 */
export const requireOrganization = cache(async (slug: string): Promise<Organization> => {
  await requireViewer(`/org/${slug}`);
  const organization = (await getMyOrganizations()).find((org) => org.slug === slug);
  if (!organization) notFound();
  return organization;
});

/**
 * For Server Actions: the organization at `slug` when the signed-in viewer belongs to it with one of
 * `roles`, otherwise null. Actions are public POST endpoints, so each one calls this first and
 * uses the returned id, never a tenant id sent by the browser.
 */
export async function organizationForAction(
  slug: string,
  roles: readonly OrgRole[] = ORG_ROLES,
): Promise<Organization | null> {
  if (typeof slug !== "string" || slug.length > 80) return null;
  const viewer = await getViewer();
  if (!viewer) return null;
  const organization = (await getMyOrganizations()).find((org) => org.slug === slug);
  return organization && roles.includes(organization.role) ? organization : null;
}
