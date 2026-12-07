import { supabaseClient } from "@/lib/supabase/client";
import { authFetch } from "@/lib/api/auth-fetch";
import { POSTGREST_IN_CHUNK } from "@/lib/utils/chunk";
import type { Tenant, TenantMember, TenantInvite, TenantRole } from "./types";

// ─── Tenant queries ───────────────────────────────────────────────────────────

export async function getTenantsForCurrentUser(): Promise<Tenant[]> {
  const {
    data: { session },
  } = await supabaseClient.auth.getSession();
  if (!session?.user) return [];

  const userId = session.user.id;

  // Global role of the caller (profiles is readable for the caller's own row only)
  const { data: userData } = await supabaseClient
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();

  const globalRole = (userData?.role as string | null)?.toLowerCase();

  let tenants: Tenant[] = [];

  if (globalRole === "owner" || globalRole === "manager") {
    // Global admins see all tenants they own
    const { data, error } = await supabaseClient
      .from("tenants")
      .select("*")
      .eq("owner_user_id", userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(`Failed to fetch tenants: ${error.message}`);
    tenants = (data as Tenant[]) || [];
  } else {
    // For other roles: fetch through tenant_members
    const { data: memberRows, error: memberError } = await supabaseClient
      .from("tenant_members")
      .select("tenant_id")
      .eq("user_id", userId)
      .eq("status", "active");
    if (memberError) throw new Error(`Failed to fetch tenant memberships: ${memberError.message}`);

    const tenantIds = (memberRows || [])
      .map((r) => (r as { tenant_id: string | null }).tenant_id)
      .filter(Boolean) as string[];

    if (tenantIds.length === 0) return [];

    const { data, error } = await supabaseClient
      .from("tenants")
      .select("*")
      .in("id", tenantIds)
      .order("created_at", { ascending: false });
    if (error) throw new Error(`Failed to fetch tenants: ${error.message}`);
    tenants = (data as Tenant[]) || [];
  }

  if (tenants.length === 0) return [];

  // Attach member_count for each tenant
  const tenantIds = tenants.map((t) => t.id);
  const { data: memberCounts } = await supabaseClient
    .from("tenant_members")
    .select("tenant_id")
    .in("tenant_id", tenantIds)
    .eq("status", "active");

  const countMap = new Map<string, number>();
  (memberCounts || []).forEach((row) => {
    const tid = (row as { tenant_id: string }).tenant_id;
    countMap.set(tid, (countMap.get(tid) ?? 0) + 1);
  });

  return tenants.map((t) => ({ ...t, member_count: countMap.get(t.id) ?? 0 }));
}

export async function getTenantById(id: string): Promise<Tenant | null> {
  const { data, error } = await supabaseClient.from("tenants").select("*").eq("id", id).single();
  if (error) {
    if (error.code === "PGRST116") return null;
    throw new Error(`Failed to fetch tenant: ${error.message}`);
  }
  return data as Tenant;
}

export async function getTenantMembers(tenantId: string): Promise<TenantMember[]> {
  // Other members' profiles are readable by the server only (profiles RLS = own row), so this goes
  // through the API route, which checks tenant access and joins the profiles.
  const res = await authFetch(`/api/tenants/${tenantId}/members`);
  if (!res.ok) throw new Error(`Failed to fetch tenant members: ${res.status}`);
  const body = (await res.json()) as { members?: TenantMember[] };
  return body.members ?? [];
}

export async function getCurrentUserTenantRole(tenantId: string): Promise<TenantRole | null> {
  const {
    data: { session },
  } = await supabaseClient.auth.getSession();
  if (!session?.user) return null;

  const { data, error } = await supabaseClient
    .from("tenant_members")
    .select("role, status")
    .eq("tenant_id", tenantId)
    .eq("user_id", session.user.id)
    .eq("status", "active")
    .maybeSingle();
  if (error) throw new Error(`Failed to check tenant role: ${error.message}`);

  const role = (data?.role as string | null)?.toLowerCase() as TenantRole | null;
  return role === "owner" || role === "manager" || role === "staff" ? role : null;
}

export async function getTenantInvites(tenantId: string): Promise<TenantInvite[]> {
  const { data, error } = await supabaseClient
    .from("tenant_invites")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Failed to fetch tenant invites: ${error.message}`);
  return (data as TenantInvite[]) || [];
}

export async function getTenantInviteByToken(token: string): Promise<TenantInvite | null> {
  const { data, error } = await supabaseClient
    .from("tenant_invites")
    .select("*")
    .eq("token", token)
    .single();
  if (error) {
    if (error.code === "PGRST116") return null;
    throw new Error(`Failed to fetch invite: ${error.message}`);
  }
  return data as TenantInvite;
}

export async function checkTenantHasData(tenantId: string): Promise<boolean> {
  const checks = await Promise.all([
    supabaseClient.from("certificates").select("id").eq("tenant_id", tenantId).limit(1),
    supabaseClient.from("templates").select("id").eq("tenant_id", tenantId).limit(1),
    supabaseClient.from("members").select("id").eq("tenant_id", tenantId).limit(1),
  ]);
  return checks.some((r) => (r.data?.length ?? 0) > 0);
}

const EXISTENCE_PAGE_LIMIT = 1000;

/**
 * Marks which tenant IDs have at least one row in `table`, skipping IDs already in `found`.
 * If a batch hits PostgREST's 1,000-row cap, already-found tenants are excluded and only the
 * remaining unresolved IDs are re-queried so large tenants never mask smaller ones.
 */
async function markTenantsWithRows(
  table: "templates" | "members" | "certificates",
  tenantIds: readonly string[],
  found: Set<string>,
): Promise<void> {
  let remaining = tenantIds.filter((id) => !found.has(id));
  while (remaining.length > 0) {
    const chunk = remaining.slice(0, POSTGREST_IN_CHUNK);
    const { data, error } = await supabaseClient
      .from(table)
      .select("tenant_id")
      .in("tenant_id", chunk)
      .limit(EXISTENCE_PAGE_LIMIT);
    if (error) throw new Error(`Failed to check ${table} for tenants: ${error.message}`);

    const rows = (data ?? []) as { tenant_id: string | null }[];
    let added = 0;
    for (const row of rows) {
      if (row.tenant_id && !found.has(row.tenant_id)) {
        found.add(row.tenant_id);
        added++;
      }
    }

    if (rows.length < EXISTENCE_PAGE_LIMIT || added === 0) {
      remaining = remaining.slice(chunk.length).filter((id) => !found.has(id));
    } else {
      remaining = remaining.filter((id) => !found.has(id));
    }
  }
}

/**
 * Returns the subset of `tenantIds` that own at least one template, member, or certificate,
 * using batched `.in()` checks instead of 3 queries per tenant.
 */
export async function getTenantsWithData(tenantIds: readonly string[]): Promise<Set<string>> {
  const found = new Set<string>();
  const uniqueIds = [...new Set(tenantIds.filter(Boolean))];
  if (uniqueIds.length === 0) return found;

  // Check smallest/most-common tables first so already-found tenants are skipped in heavier tables.
  await markTenantsWithRows("templates", uniqueIds, found);
  await markTenantsWithRows("members", uniqueIds, found);
  await markTenantsWithRows("certificates", uniqueIds, found);
  return found;
}
