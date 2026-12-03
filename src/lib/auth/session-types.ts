import type { AppRole } from "@/features/auth/roles";

/** Shapes returned by src/lib/auth/session.ts, importable from client components too. */

export type OrgRole = "owner" | "manager" | "staff";

export const ORG_ROLES: readonly OrgRole[] = ["owner", "manager", "staff"];

export interface Viewer {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  /** Global role from `profiles`: decides who may create organizations. */
  role: AppRole;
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
