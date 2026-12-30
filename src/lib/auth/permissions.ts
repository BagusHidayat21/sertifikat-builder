/**
 * Centralized 2-layer RBAC permissions (docs/SAAS_BLUEPRINT.md §4).
 *
 * Pure module: safe to import from Server Components, API routes, Server Actions, and Client Components.
 *
 * Layer 1 — Platform / Internal Certivo Roles (`profiles.platform_role`):
 *   admin_certivo | team_certivo | billing_certivo | support_certivo
 *
 * Layer 2 — Tenant / Customer Roles (`tenant_members.role` mapped to canonical SaaS names):
 *   owner   -> admin_tenant
 *   manager -> team_tenant
 *   staff   -> team_tenant
 *   user    -> user (recipient portal /my-certificates)
 */

import type { OrgRole } from "./session-types";

export const PLATFORM_ROLES = [
  "admin_certivo",
  "team_certivo",
  "billing_certivo",
  "support_certivo",
] as const;

export type PlatformRole = (typeof PLATFORM_ROLES)[number];

export const TENANT_ROLES = ["admin_tenant", "team_tenant", "user"] as const;

export type TenantRole = (typeof TENANT_ROLES)[number];

export type PlatformCapability =
  | "manage_staff"
  | "manage_pricing"
  | "manage_promos"
  | "adjust_wallet"
  | "view_all_tenants"
  | "view_revenue"
  | "suspend_tenant"
  | "suspend_tenant_billing"
  | "view_diagnostics"
  | "view_audit_logs"
  | "manage_support";

export type TenantCapability =
  | "manage_org"
  | "manage_team"
  | "manage_api_keys"
  | "manage_webhooks"
  | "manage_billing"
  | "view_wallet"
  | "manage_templates"
  | "issue_certificates"
  | "renew_certificates"
  | "delete_certificates"
  | "delete_members"
  | "view_audit_logs"
  | "view_own_certificates";

const PLATFORM_MATRIX: Readonly<Record<PlatformRole, readonly PlatformCapability[]>> = {
  admin_certivo: [
    "manage_staff",
    "manage_pricing",
    "manage_promos",
    "adjust_wallet",
    "view_all_tenants",
    "view_revenue",
    "suspend_tenant",
    "suspend_tenant_billing",
    "view_diagnostics",
    "view_audit_logs",
    "manage_support",
  ],
  team_certivo: ["view_all_tenants", "view_diagnostics", "view_audit_logs", "manage_support"],
  billing_certivo: [
    "manage_promos",
    "adjust_wallet",
    "view_all_tenants",
    "view_revenue",
    "suspend_tenant_billing",
    "view_audit_logs",
    "manage_support",
  ],
  support_certivo: ["view_all_tenants", "view_diagnostics", "view_audit_logs", "manage_support"],
};

const TENANT_MATRIX: Readonly<Record<TenantRole, readonly TenantCapability[]>> = {
  admin_tenant: [
    "manage_org",
    "manage_team",
    "manage_api_keys",
    "manage_webhooks",
    "manage_billing",
    "view_wallet",
    "manage_templates",
    "issue_certificates",
    "renew_certificates",
    "delete_certificates",
    "delete_members",
    "view_audit_logs",
    "view_own_certificates",
  ],
  team_tenant: [
    "view_wallet",
    "manage_templates",
    "issue_certificates",
    "renew_certificates",
    "view_own_certificates",
  ],
  user: ["view_own_certificates"],
};

export function normalizePlatformRole(raw: unknown): PlatformRole | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim().toLowerCase();
  return (PLATFORM_ROLES as readonly string[]).includes(value) ? (value as PlatformRole) : null;
}

/** Maps a database tenant_members.role (or legacy value) into the canonical 2-layer TenantRole. */
export function toTenantRole(raw: OrgRole | "user" | string | null | undefined): TenantRole | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim().toLowerCase();
  if (value === "admin_tenant" || value === "owner") return "admin_tenant";
  if (value === "team_tenant" || value === "manager" || value === "staff") return "team_tenant";
  if (value === "user") return "user";
  return null;
}

export function canPlatform(
  role: PlatformRole | null | undefined,
  capability: PlatformCapability,
): boolean {
  if (!role) return false;
  return PLATFORM_MATRIX[role].includes(capability);
}

export function canTenant(
  role: TenantRole | OrgRole | "user" | null | undefined,
  capability: TenantCapability,
): boolean {
  const canonical = toTenantRole(role);
  if (!canonical) return false;
  return TENANT_MATRIX[canonical].includes(capability);
}
