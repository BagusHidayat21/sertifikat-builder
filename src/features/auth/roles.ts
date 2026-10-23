/**
 * Role helpers shared by client and server code.
 *
 * Pure functions only: no Supabase and no React imports.
 */
import type { Role } from "@/features/auth/types";

export type AppRole = Exclude<Role, null>;

/** Global roles that may use the dashboard (tenants, templates, certificates, data). */
export const DASHBOARD_ROLES: AppRole[] = ["owner", "manager", "staff"];

/** Map a raw DB role (including legacy names) to an AppRole, or null if unknown. */
export function normalizeRole(raw: unknown): AppRole | null {
  const r = typeof raw === "string" ? raw.toLowerCase().trim() : "";
  if (r === "owner" || r === "manager" || r === "staff" || r === "user") return r;
  if (r === "admin") return "owner";
  if (r === "team" || r === "member") return "manager";
  if (r === "public") return "user";
  return null;
}
