import { supabaseClient } from "@/lib/supabase/client";
import type { Member } from "./types";

// ─── Queries ──────────────────────────────────────────────────────────────────

export async function getMembers(useCache: boolean = true): Promise<Member[]> {
  if (useCache && typeof window !== "undefined") {
    const { dataCache, CACHE_KEYS } = await import("@/lib/cache/data-cache");
    return dataCache.getOrFetch<Member[]>(
      CACHE_KEYS.MEMBERS,
      async () => {
        const { data, error } = await supabaseClient
          .from("members")
          .select("*")
          .order("created_at", { ascending: false });
        if (error) throw new Error(`Failed to fetch members: ${error.message}`);
        return (data as Member[]) || [];
      },
      10 * 60 * 1000,
    );
  }
  const { data, error } = await supabaseClient
    .from("members")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Failed to fetch members: ${error.message}`);
  return (data as Member[]) || [];
}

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

export async function getMember(id: string): Promise<Member> {
  const { data, error } = await supabaseClient
    .from("members")
    .select("*")
    .eq("id", id)
    .single();
  if (error) throw new Error(`Failed to fetch member: ${error.message}`);
  if (!data) throw new Error("Member not found");
  return data as Member;
}
