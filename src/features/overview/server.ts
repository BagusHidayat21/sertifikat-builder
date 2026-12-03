import "server-only";

import { cache } from "react";
import { createSessionServerClient } from "@/lib/supabase/server";
import { checklistFrom, startOfMonth, type OverviewCounts } from "./service";

/**
 * Numbers for the overview of one organization, counted in the database as the signed-in user
 * (RLS limits them to the organization; the tenant filter is there as well).
 */
export const getOverview = cache(async (tenantId: string, now = new Date()) => {
  const sb = await createSessionServerClient();
  const count = async (query: PromiseLike<{ count: number | null; error: unknown }>) => {
    const { count: value, error } = await query;
    if (error) throw new Error("Counting for the overview failed");
    return value ?? 0;
  };

  const [templates, readyTemplates, certificates, certificatesThisMonth, recipients, team] =
    await Promise.all([
      count(
        sb.from("templates").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId),
      ),
      count(
        sb
          .from("templates")
          .select("id", { count: "exact", head: true })
          .eq("tenant_id", tenantId)
          .eq("is_layout_configured", true),
      ),
      count(
        sb
          .from("certificates")
          .select("id", { count: "exact", head: true })
          .eq("tenant_id", tenantId),
      ),
      count(
        sb
          .from("certificates")
          .select("id", { count: "exact", head: true })
          .eq("tenant_id", tenantId)
          .gte("created_at", startOfMonth(now).toISOString()),
      ),
      count(
        sb.from("members").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId),
      ),
      count(
        sb
          .from("tenant_members")
          .select("id", { count: "exact", head: true })
          .eq("tenant_id", tenantId)
          .eq("status", "active"),
      ),
    ]);

  const counts: OverviewCounts = {
    templates,
    readyTemplates,
    certificates,
    certificatesThisMonth,
    recipients,
    team,
  };
  return { counts, checklist: checklistFrom(counts) };
});
