import { supabaseClient } from "@/lib/supabase/client";
import type { Member } from "./types";

// ─── Queries ──────────────────────────────────────────────────────────────────

export async function getMembersForTenant(tenantId: string): Promise<Member[]> {
  if (!tenantId) return [];
  const { data, error } = await supabaseClient
    .from("members")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Failed to fetch members for tenant: ${error.message}`);
  return (data as Member[]) || [];
}
