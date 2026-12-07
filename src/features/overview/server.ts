import "server-only";

import { cache } from "react";
import { createSessionServerClient } from "@/lib/supabase/server";
import { bucketCreatedAtByMonth, checklistFrom, monthRanges, type OverviewCounts } from "./service";

/** Months shown in the issuance chart, the current one included. */
export const CHART_MONTHS = 6;

const SINGLE_QUERY_ROW_CAP = 1000;

export interface RecentCertificate {
  id: string;
  certificateNo: string;
  recipient: string;
  issueDate: string;
  expiredDate: string | null;
  thumbnail: string | null;
  templateName: string | null;
}

export interface RecentTemplate {
  id: string;
  name: string;
  ready: boolean;
  portrait: boolean;
  image_path: string | null;
  certificate_image_url: string | null;
}

/**
 * Everything the overview of one organization shows, read in the database as the signed-in user
 * (RLS limits it to the organization; the tenant filter is there as well).
 */
export const getOverview = cache(async (tenantId: string, now = new Date()) => {
  const sb = await createSessionServerClient();
  const count = async (query: PromiseLike<{ count: number | null; error: unknown }>) => {
    const { count: value, error } = await query;
    if (error) throw new Error("Counting for the overview failed");
    return value ?? 0;
  };
  const head = { count: "exact", head: true } as const;
  const months = monthRanges(now, CHART_MONTHS);
  const windowStart = months[0].start.toISOString();
  const windowEnd = months[months.length - 1].end.toISOString();

  const [templateRows, certificates, recipients, team, windowCerts, recent, shelf] =
    await Promise.all([
      sb
        .from("templates")
        .select("is_layout_configured", { count: "exact" })
        .eq("tenant_id", tenantId)
        .limit(SINGLE_QUERY_ROW_CAP),
      count(sb.from("certificates").select("id", head).eq("tenant_id", tenantId)),
      count(sb.from("members").select("id", head).eq("tenant_id", tenantId)),
      count(
        sb
          .from("tenant_members")
          .select("id", head)
          .eq("tenant_id", tenantId)
          .eq("status", "active"),
      ),
      sb
        .from("certificates")
        .select("created_at", { count: "exact" })
        .eq("tenant_id", tenantId)
        .gte("created_at", windowStart)
        .lt("created_at", windowEnd)
        .limit(SINGLE_QUERY_ROW_CAP),
      sb
        .from("certificates")
        .select(
          "id, certificate_no, name, issue_date, expired_date, certificate_thumbnail_url, certificate_image_url, templates(name)",
        )
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: false })
        .limit(6),
      sb
        .from("templates")
        .select("id, name, orientation, is_layout_configured, image_path, certificate_image_url")
        .eq("tenant_id", tenantId)
        .order("updated_at", { ascending: false })
        .limit(4),
    ]);

  if (templateRows.error) throw new Error("Counting for the overview failed");
  if (windowCerts.error) throw new Error("Counting for the overview failed");
  if (recent.error) throw new Error("Loading recent certificates failed");
  if (shelf.error) throw new Error("Loading templates failed");

  const fetchedTemplates = templateRows.data ?? [];
  const templates = templateRows.count ?? fetchedTemplates.length;
  const readyTemplates =
    templates <= fetchedTemplates.length
      ? fetchedTemplates.filter((row) => Boolean(row.is_layout_configured)).length
      : await count(
          sb
            .from("templates")
            .select("id", head)
            .eq("tenant_id", tenantId)
            .eq("is_layout_configured", true),
        );

  const fetchedWindowCerts = windowCerts.data ?? [];
  const windowTotal = windowCerts.count ?? fetchedWindowCerts.length;
  const perMonth =
    windowTotal <= fetchedWindowCerts.length
      ? bucketCreatedAtByMonth(
          fetchedWindowCerts.map((row) => row.created_at as string),
          months,
        )
      : await Promise.all(
          months.map(({ start, end }) =>
            count(
              sb
                .from("certificates")
                .select("id", head)
                .eq("tenant_id", tenantId)
                .gte("created_at", start.toISOString())
                .lt("created_at", end.toISOString()),
            ),
          ),
        );

  const counts: OverviewCounts = {
    templates,
    readyTemplates,
    certificates,
    certificatesThisMonth: perMonth[perMonth.length - 1] ?? 0,
    recipients,
    team,
  };

  const recentCertificates: RecentCertificate[] = (recent.data ?? []).map((row) => {
    const template = row.templates as unknown as { name: string } | null;
    return {
      id: row.id as string,
      certificateNo: row.certificate_no as string,
      recipient: row.name as string,
      issueDate: row.issue_date as string,
      expiredDate: (row.expired_date as string | null) ?? null,
      thumbnail:
        (row.certificate_thumbnail_url as string | null) ||
        (row.certificate_image_url as string | null) ||
        null,
      templateName: template?.name ?? null,
    };
  });

  const recentTemplates: RecentTemplate[] = (shelf.data ?? []).map((row) => ({
    id: row.id as string,
    name: row.name as string,
    ready: Boolean(row.is_layout_configured),
    portrait: row.orientation === "portrait",
    image_path: (row.image_path as string | null) ?? null,
    certificate_image_url: (row.certificate_image_url as string | null) ?? null,
  }));

  return {
    counts,
    checklist: checklistFrom(counts),
    issuance: months.map(({ start }, index) => ({ month: start, count: perMonth[index] ?? 0 })),
    recentCertificates,
    recentTemplates,
  };
});

export type Overview = Awaited<ReturnType<typeof getOverview>>;
