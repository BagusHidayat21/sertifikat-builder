import "server-only";

import { cache } from "react";
import { createSessionServerClient } from "@/lib/supabase/server";
import { pageRange, PAGE_SIZE, searchPattern } from "@/lib/utils/list-params";
import { groupIssueBatches, type IssueBatch } from "./issue-batches";

export type CertificateStatus = "valid" | "expired";

export interface CertificateFilters {
  q: string;
  page: number;
  /** Template id, or "" for every template. */
  template: string;
  status: CertificateStatus | "";
}

/** A certificate as the dashboard lists it (tenant members only). */
export interface CertificateRow {
  id: string;
  certificateNo: string;
  name: string;
  email: string | null;
  templateId: string | null;
  templateName: string | null;
  category: string | null;
  issueDate: string;
  expiredDate: string | null;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  scoreImageUrl: string | null;
  pdfUrl: string | null;
  xid: string | null;
  createdAt: string;
}

const COLUMNS =
  "id, certificate_no, name, template_id, category, issue_date, expired_date, certificate_image_url, certificate_thumbnail_url, score_image_url, pdf_url, xid, created_at, members(email), templates(name)";

/** Today in Indonesia (WIB) as YYYY-MM-DD, the day certificates expire on. */
export function todayInJakarta(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(now);
}

function toRow(row: Record<string, unknown>): CertificateRow {
  const member = row.members as { email: string | null } | null;
  const template = row.templates as { name: string } | null;
  return {
    id: row.id as string,
    certificateNo: row.certificate_no as string,
    name: row.name as string,
    email: member?.email ?? null,
    templateId: (row.template_id as string | null) ?? null,
    templateName: template?.name ?? null,
    category: (row.category as string | null) ?? null,
    issueDate: row.issue_date as string,
    expiredDate: (row.expired_date as string | null) ?? null,
    imageUrl: (row.certificate_image_url as string | null) ?? null,
    thumbnailUrl: (row.certificate_thumbnail_url as string | null) ?? null,
    scoreImageUrl: (row.score_image_url as string | null) ?? null,
    pdfUrl: (row.pdf_url as string | null) ?? null,
    xid: (row.xid as string | null) ?? null,
    createdAt: row.created_at as string,
  };
}

/** One page of an organization's certificates, newest first, with search and filters. */
export const listCertificates = cache(
  async (
    tenantId: string,
    filters: CertificateFilters,
  ): Promise<{ rows: CertificateRow[]; total: number }> => {
    const sb = await createSessionServerClient();
    const { from, to } = pageRange(filters.page, PAGE_SIZE);
    let query = sb
      .from("certificates")
      .select(COLUMNS, { count: "exact" })
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .range(from, to);

    const pattern = searchPattern(filters.q);
    if (pattern) {
      query = query.or(
        `name.ilike.${pattern},certificate_no.ilike.${pattern},check_number.ilike.${pattern}`,
      );
    }
    if (filters.template) query = query.eq("template_id", filters.template);
    const today = todayInJakarta();
    if (filters.status === "expired") query = query.lt("expired_date", today);
    if (filters.status === "valid")
      query = query.or(`expired_date.is.null,expired_date.gte.${today}`);

    const { data, error, count } = await query;
    if (error) throw new Error(`Loading certificates failed: ${error.message}`);

    return {
      total: count ?? 0,
      rows: (data ?? []).map((row) => toRow(row as Record<string, unknown>)),
    };
  },
);

/** The organization's templates by name, for filters and pickers. */
export const listTemplateOptions = cache(
  async (tenantId: string): Promise<{ id: string; name: string }[]> => {
    const sb = await createSessionServerClient();
    const { data, error } = await sb
      .from("templates")
      .select("id, name")
      .eq("tenant_id", tenantId)
      .order("name", { ascending: true });
    if (error) throw new Error(`Loading templates failed: ${error.message}`);
    return (data ?? []).map((row) => ({ id: row.id as string, name: row.name as string }));
  },
);

/** How many of the newest certificates the issue history reads back. */
const HISTORY_WINDOW = 400;

/**
 * The organization's latest issues: its newest certificates grouped into runs (see
 * issue-batches.ts), newest first. A run cut off by the read window is left out.
 */
export const listRecentIssues = cache(
  async (tenantId: string, limit = 8): Promise<IssueBatch<CertificateRow>[]> => {
    const sb = await createSessionServerClient();
    const { data, error } = await sb
      .from("certificates")
      .select(COLUMNS)
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(HISTORY_WINDOW);
    if (error) throw new Error(`Loading recent issues failed: ${error.message}`);

    const rows = (data ?? []).map((row) => toRow(row as Record<string, unknown>));
    const batches = groupIssueBatches(rows);
    if (rows.length === HISTORY_WINDOW && batches.length > 1) batches.pop();
    return batches.slice(0, limit);
  },
);
