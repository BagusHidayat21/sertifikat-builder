import "server-only";

import { cache } from "react";
import { deriveTenantCodeFromName } from "@/features/certificates/default-numbering";
import { createSessionServerClient } from "@/lib/supabase/server";
import { ORG_ROLES, type OrgRole } from "@/lib/auth/session-types";

export interface TeamMember {
  memberId: string;
  userId: string;
  role: OrgRole;
  active: boolean;
  joinedAt: string;
  /** Null until the tenant_team() migration is applied on the server. */
  email: string | null;
  name: string | null;
  avatarUrl: string | null;
}

export interface TeamInvite {
  id: string;
  token: string;
  role: "manager" | "staff";
  expiresAt: string | null;
  createdAt: string;
}

export interface OrganizationSettings {
  name: string;
  slug: string;
  code: string;
  type: string | null;
  description: string | null;
  logoUrl: string | null;
  createdAt: string;
}

function toRole(value: unknown): OrgRole {
  return ORG_ROLES.includes(value as OrgRole) ? (value as OrgRole) : "staff";
}

/**
 * The people of an organization. Names and emails come from public.tenant_team() (members only);
 * without that function (migration not applied yet) the list still shows roles from tenant_members.
 */
export const getTeam = cache(async (tenantId: string): Promise<TeamMember[]> => {
  const sb = await createSessionServerClient();
  const { data, error } = await sb.rpc("tenant_team", { p_tenant: tenantId });
  if (!error) {
    return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
      memberId: row.member_id as string,
      userId: row.user_id as string,
      role: toRole(row.role),
      active: row.status === "active",
      joinedAt: row.joined_at as string,
      email: (row.email as string | null) ?? null,
      name: ((row.full_name as string | null) ?? "").trim() || null,
      avatarUrl: (row.avatar_url as string | null) ?? null,
    }));
  }

  // PGRST202 = the function is not in the API's schema cache: the migration is not applied on this
  // database yet. That is an expected state, so fall back quietly; anything else is a real failure.
  if (error.code !== "PGRST202") {
    console.error("[tenants] tenant_team failed, falling back:", error.message);
  }
  const fallback = await sb
    .from("tenant_members")
    .select("id, user_id, role, status, created_at")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: true });
  if (fallback.error) throw new Error(`Loading the team failed: ${fallback.error.message}`);
  return (fallback.data ?? []).map((row) => ({
    memberId: row.id as string,
    userId: row.user_id as string,
    role: toRole(row.role),
    active: row.status === "active",
    joinedAt: row.created_at as string,
    email: null,
    name: null,
    avatarUrl: null,
  }));
});

export interface InviteOverview {
  active: TeamInvite[];
  inactiveCount: number;
}

export interface TeamActivityItem {
  id: string;
  action: string;
  actorName: string | null;
  actorRole: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

/** Recent team and invite audit entries for the organization (owners and managers only, by RLS). */
export const getTeamActivity = cache(async (tenantId: string): Promise<TeamActivityItem[]> => {
  const sb = await createSessionServerClient();
  const { data, error } = await sb
    .from("audit_logs")
    .select("id, actor_user_id, actor_role, action, metadata, created_at")
    .eq("tenant_id", tenantId)
    .in("resource_type", ["tenant_member", "tenant_invite"])
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) {
    console.error("[tenants] getTeamActivity failed:", error.message);
    return [];
  }

  const rows = (data ?? []) as Array<Record<string, unknown>>;
  const actorIds = [
    ...new Set(
      rows
        .map((r) => (typeof r.actor_user_id === "string" ? r.actor_user_id : ""))
        .filter(Boolean),
    ),
  ];

  const profiles = new Map<string, string | null>();
  if (actorIds.length > 0) {
    const { data: profileRows } = await sb
      .from("profiles")
      .select("id, full_name, email")
      .in("id", actorIds);
    for (const p of profileRows ?? []) {
      const fullName = ((p.full_name as string | null) ?? "").trim();
      profiles.set(String(p.id), fullName || (p.email as string | null) || null);
    }
  }

  return rows.map((row) => ({
    id: String(row.id),
    action: String(row.action),
    actorName:
      typeof row.actor_user_id === "string" ? (profiles.get(row.actor_user_id) ?? null) : null,
    actorRole: (row.actor_role as string | null) ?? null,
    metadata:
      row.metadata && typeof row.metadata === "object"
        ? (row.metadata as Record<string, unknown>)
        : {},
    createdAt: String(row.created_at),
  }));
});

/** Open invite links + count of old revoked/expired invites (owners and managers only, by RLS). */
export const getInviteOverview = cache(async (tenantId: string): Promise<InviteOverview> => {
  const sb = await createSessionServerClient();
  const { data, error } = await sb
    .from("tenant_invites")
    .select("id, token, role, status, expires_at, created_at")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Loading invites failed: ${error.message}`);

  const now = Date.now();
  const active: TeamInvite[] = [];
  let inactiveCount = 0;

  for (const row of data ?? []) {
    const expired = Boolean(row.expires_at) && new Date(row.expires_at as string).getTime() <= now;
    const isActive = (row.status === "pending" || row.status === "active") && !expired;
    if (isActive) {
      active.push({
        id: row.id as string,
        token: row.token as string,
        role: row.role === "manager" ? "manager" : "staff",
        expiresAt: (row.expires_at as string | null) ?? null,
        createdAt: row.created_at as string,
      });
    } else {
      inactiveCount++;
    }
  }

  return { active, inactiveCount };
});

/** The editable details of an organization. */
export const getOrganizationSettings = cache(
  async (tenantId: string): Promise<OrganizationSettings | null> => {
    const sb = await createSessionServerClient();
    const { data, error } = await sb
      .from("tenants")
      .select("name, slug, code, tenant_type, description, logo_url, created_at")
      .eq("id", tenantId)
      .maybeSingle();

    if (!error) {
      if (!data) return null;
      const name = data.name as string;
      return {
        name,
        slug: data.slug as string,
        code: (data.code as string | null) || deriveTenantCodeFromName(name),
        type: (data.tenant_type as string | null) ?? null,
        description: (data.description as string | null) ?? null,
        logoUrl: (data.logo_url as string | null) ?? null,
        createdAt: data.created_at as string,
      };
    }

    // 42703 / PGRST204 = `tenants.code` migration has not been applied on this database yet.
    if (error.code !== "42703" && error.code !== "PGRST204") {
      throw new Error(`Loading the organization failed: ${error.message}`);
    }

    const fallback = await sb
      .from("tenants")
      .select("name, slug, tenant_type, description, logo_url, created_at")
      .eq("id", tenantId)
      .maybeSingle();
    if (fallback.error)
      throw new Error(`Loading the organization failed: ${fallback.error.message}`);
    if (!fallback.data) return null;
    const name = fallback.data.name as string;
    return {
      name,
      slug: fallback.data.slug as string,
      code: deriveTenantCodeFromName(name),
      type: (fallback.data.tenant_type as string | null) ?? null,
      description: (fallback.data.description as string | null) ?? null,
      logoUrl: (fallback.data.logo_url as string | null) ?? null,
      createdAt: fallback.data.created_at as string,
    };
  },
);
