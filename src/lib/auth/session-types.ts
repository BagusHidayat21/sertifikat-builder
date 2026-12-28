import type { AppRole } from "@/features/auth/roles";
import type { PlatformRole } from "./permissions";

/** Shapes returned by src/lib/auth/session.ts, importable from client components too. */

export type OrgRole = "owner" | "manager" | "staff";

export const ORG_ROLES: readonly OrgRole[] = ["owner", "manager", "staff"];

export interface Viewer {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  /** True once `auth.users.email_confirmed_at` is set on the Auth server. */
  emailConfirmed: boolean;
  /** Global role from `profiles`: decides who may create organizations. */
  role: AppRole;
  /** Internal Certify platform role (`profiles.platform_role`), or null for regular customers. */
  platformRole: PlatformRole | null;
}

export interface Organization {
  id: string;
  slug: string;
  name: string;
  logoUrl: string | null;
  /** The viewer's role in this organization. */
  role: OrgRole;
}

/** True when `role` may do something limited to `allowed` roles. */
export function hasOrgRole(role: OrgRole, allowed: readonly OrgRole[]): boolean {
  return allowed.includes(role);
}
