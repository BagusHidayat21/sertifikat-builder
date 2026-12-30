import { supabaseClient } from "@/lib/supabase/client";
import type { Member } from "./types";

// ─── Queries ──────────────────────────────────────────────────────────────────

const MEMBER_COLUMNS =
  "id, name, tenant_id, organization, phone, email, job, date_of_birth, address, city, notes, created_at, updated_at";

export async function getMembersForTenant(tenantId: string): Promise<Member[]> {
  if (!tenantId) return [];
  const { data, error } = await supabaseClient
    .from("members")
    .select(MEMBER_COLUMNS)
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Failed to fetch members for tenant: ${error.message}`);
  return (data as Member[]) || [];
}
