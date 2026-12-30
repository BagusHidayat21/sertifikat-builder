import "server-only";

import { cache } from "react";
import { createSessionServerClient } from "@/lib/supabase/server";
import type { RetentionStatus } from "@/lib/billing/retention";
import { formatIsoDateInTimeZone } from "@/lib/i18n/format";
import { getUserTimeZone } from "@/lib/i18n/server";
import { DEFAULT_TIMEZONE } from "@/lib/i18n/timezone";
import { pageRange, PAGE_SIZE, searchPattern } from "@/lib/utils/list-params";
import { groupIssueBatches, UNGROUPED_BATCH, type IssueBatch } from "./issue-batches";

export type CertificateStatus = "valid" | "expired";
export type CertificateEmailFilter = "sent" | "unsent";
export type CertificateSort =
  "newest" | "oldest" | "name_asc" | "name_desc" | "number_asc" | "number_desc";
export type CertificateListView = "list" | "card" | "grouped";

export interface CertificateFilters {
  q: string;
  page: number;
  perPage?: number;
  /** Template id, or "" for every template. */
  template: string;
  status: CertificateStatus | "";
  /** Storage retention status, or "" for every status. */
  retention?: RetentionStatus | "";
  /** Email delivery status, or "" for all. */
  email?: CertificateEmailFilter | "";
  /** Issue date range (YYYY-MM-DD), inclusive. */
  dateFrom?: string;
  dateTo?: string;
  /** List ordering (default: newest issued). */
  sort?: CertificateSort | "";
  /** Batch/group name, UNGROUPED_BATCH ("__none__"), or "" for every batch. */
  batch: string;
}

export interface IssueHistoryFilters {
  q: string;
  template: string;
  batch: string;
}

export interface BatchOption {
  name: string;
  count: number;
}

export interface BatchOptionsResult {
  batches: BatchOption[];
  ungroupedCount: number;
}

/** A certificate as the dashboard lists it (tenant members only). */
export interface CertificateRow {
  id: string;
  certificateNo: string;
  checkNumber: string | null;
  name: string;
  email: string | null;
  templateId: string | null;
  templateName: string | null;
  templateUpdatedAt: string | null;
  batchName: string | null;
  category: string | null;
  issueDate: string;
  expiredDate: string | null;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  scoreImageUrl: string | null;
  pdfUrl: string | null;
  xid: string | null;
  emailSentAt: string | null;
  storageExpiresAt: string | null;
  retentionStatus: RetentionStatus;
  lastRenewedAt: string | null;
  createdAt: string;
  updatedAt: string | null;
}

const COLUMNS =
  "id, certificate_no, check_number, name, template_id, batch_name, category, issue_date, expired_date, certificate_image_url, certificate_thumbnail_url, score_image_url, pdf_url, xid, email_sent_at, storage_expires_at, retention_status, last_renewed_at, created_at, updated_at, members(email), templates(name, updated_at)";

/** Today in any IANA timezone as YYYY-MM-DD. */
export function todayInTimeZone(timeZone: string = DEFAULT_TIMEZONE, now = new Date()): string {
  return formatIsoDateInTimeZone(now, timeZone);
}

/** Today in Indonesia (WIB) as YYYY-MM-DD, the day certificates expire on. */
export function todayInJakarta(now = new Date()): string {
  return todayInTimeZone("Asia/Jakarta", now);
}

function toRow(row: Record<string, unknown>): CertificateRow {
  const member = row.members as { email: string | null } | null;
  const template = row.templates as { name: string; updated_at?: string | null } | null;
  return {
    id: row.id as string,
    certificateNo: row.certificate_no as string,
    checkNumber: (row.check_number as string | null) ?? null,
    name: row.name as string,
    email: member?.email ?? null,
    templateId: (row.template_id as string | null) ?? null,
    templateName: template?.name ?? null,
    templateUpdatedAt: template?.updated_at ?? null,
    batchName: (row.batch_name as string | null) ?? null,
    category: (row.category as string | null) ?? null,
    issueDate: row.issue_date as string,
    expiredDate: (row.expired_date as string | null) ?? null,
    imageUrl: (row.certificate_image_url as string | null) ?? null,
    thumbnailUrl: (row.certificate_thumbnail_url as string | null) ?? null,
    scoreImageUrl: (row.score_image_url as string | null) ?? null,
    pdfUrl: (row.pdf_url as string | null) ?? null,
    xid: (row.xid as string | null) ?? null,
    emailSentAt: (row.email_sent_at as string | null) ?? null,
    storageExpiresAt: (row.storage_expires_at as string | null) ?? null,
    retentionStatus:
      row.retention_status === "expiring_soon" ||
      row.retention_status === "grace_period" ||
      row.retention_status === "archived"
        ? row.retention_status
        : "active",
    lastRenewedAt: (row.last_renewed_at as string | null) ?? null,
    createdAt: row.created_at as string,
    updatedAt: (row.updated_at as string | null) ?? null,
  };
}

interface Filterable<Q> {
  or(filters: string): Q;
  eq(column: string, value: string): Q;
  lt(column: string, value: string): Q;
  gte(column: string, value: string): Q;
  lte(column: string, value: string): Q;
  is(column: string, value: null): Q;
  not(column: string, operator: string, value: null): Q;
}

/** The list's search and filters, shared by the page, "every match" ids, and issue history. */
function withFilters<Q extends Filterable<Q>>(
  query: Q,
  filters: Pick<
    CertificateFilters,
    "q" | "template" | "batch" | "retention" | "email" | "dateFrom" | "dateTo"
  > & {
    status?: CertificateStatus | "";
  },
  timeZone: string = DEFAULT_TIMEZONE,
): Q {
  let out = query;
  const pattern = searchPattern(filters.q);
  if (pattern) {
    out = out.or(
      `name.ilike.${pattern},certificate_no.ilike.${pattern},check_number.ilike.${pattern},batch_name.ilike.${pattern}`,
    );
  }
  if (filters.template) out = out.eq("template_id", filters.template);
  if (filters.batch === UNGROUPED_BATCH) {
    out = out.is("batch_name", null);
  } else if (filters.batch) {
    out = out.eq("batch_name", filters.batch);
  }
  const today = todayInTimeZone(timeZone);
  if (filters.status === "expired") out = out.lt("expired_date", today);
  if (filters.status === "valid") out = out.or(`expired_date.is.null,expired_date.gte.${today}`);
  if (filters.retention) out = out.eq("retention_status", filters.retention);
  if (filters.email === "sent") out = out.not("email_sent_at", "is", null);
  if (filters.email === "unsent") out = out.is("email_sent_at", null);
  if (filters.dateFrom) out = out.gte("issue_date", filters.dateFrom);
  if (filters.dateTo) out = out.lte("issue_date", filters.dateTo);
  return out;
}

function applySort<Q extends { order(column: string, opts: { ascending: boolean }): Q }>(
  query: Q,
  sort?: CertificateSort | "",
): Q {
  switch (sort) {
    case "oldest":
      return query.order("created_at", { ascending: true }).order("id", { ascending: true });
    case "name_asc":
      return query.order("name", { ascending: true }).order("id", { ascending: true });
    case "name_desc":
      return query.order("name", { ascending: false }).order("id", { ascending: false });
    case "number_asc":
      return query.order("certificate_no", { ascending: true }).order("id", { ascending: true });
    case "number_desc":
      return query.order("certificate_no", { ascending: false }).order("id", { ascending: false });
    default:
      return query.order("created_at", { ascending: false }).order("id", { ascending: false });
  }
}

/** One page of an organization's certificates with search, filters, and sorting. */
export const listCertificates = cache(
  async (
    tenantId: string,
    filters: CertificateFilters,
  ): Promise<{ rows: CertificateRow[]; total: number }> => {
    const [sb, timeZone] = await Promise.all([createSessionServerClient(), getUserTimeZone()]);
    const { from, to } = pageRange(filters.page, filters.perPage ?? PAGE_SIZE);
    const ordered = applySort(
      sb.from("certificates").select(COLUMNS, { count: "exact" }).eq("tenant_id", tenantId),
      filters.sort,
    );
    const query = withFilters(ordered.range(from, to), filters, timeZone);

    const { data, error, count } = await query;
    if (error) throw new Error(`Loading certificates failed: ${error.message}`);

    return {
      total: count ?? 0,
      rows: (data ?? []).map((row) => toRow(row as Record<string, unknown>)),
    };
  },
);

/** Rows per PostgREST page when reading all matching certificate ids (matches max_rows). */
const ID_PAGE_SIZE = 1000;

/** Ids of every certificate matching the list's search and filters (all pages), newest first. */
export const listCertificateIds = cache(
  async (tenantId: string, filters: CertificateFilters): Promise<string[]> => {
    const [sb, timeZone] = await Promise.all([createSessionServerClient(), getUserTimeZone()]);
    const ids: string[] = [];
    for (let offset = 0; ; offset += ID_PAGE_SIZE) {
      const { data, error } = await withFilters(
        sb
          .from("certificates")
          .select("id")
          .eq("tenant_id", tenantId)
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .range(offset, offset + ID_PAGE_SIZE - 1),
        filters,
        timeZone,
      );
      if (error) throw new Error(`Loading certificate ids failed: ${error.message}`);
      const page = (data ?? []) as { id: string }[];
      for (const row of page) ids.push(row.id);
      if (page.length < ID_PAGE_SIZE) break;
    }
    return ids;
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

/** Distinct batch/group names of an organization's certificates (newest first) with counts. */
export const listBatchOptions = cache(async (tenantId: string): Promise<BatchOptionsResult> => {
  const sb = await createSessionServerClient();
  const { data: rpcData, error: rpcError } = await sb.rpc("list_tenant_batch_counts", {
    p_tenant_id: tenantId,
  });

  if (!rpcError && Array.isArray(rpcData)) {
    const batches: BatchOption[] = [];
    let ungroupedCount = 0;
    for (const row of rpcData as { batch_name: string | null; cert_count: number | string }[]) {
      const count = Number(row.cert_count ?? 0);
      if (!row.batch_name) {
        ungroupedCount += count;
      } else {
        batches.push({ name: row.batch_name, count });
      }
    }
    return { batches, ungroupedCount };
  }

  // Fallback for environments where the `list_tenant_batch_counts` migration has not been applied yet.
  const counts = new Map<string, BatchOption>();
  let ungroupedCount = 0;

  for (let offset = 0; ; offset += ID_PAGE_SIZE) {
    const { data, error } = await sb
      .from("certificates")
      .select("batch_name")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + ID_PAGE_SIZE - 1);
    if (error) throw new Error(`Loading batch options failed: ${error.message}`);
    const page = (data ?? []) as { batch_name: string | null }[];
    for (const row of page) {
      const name = row.batch_name?.trim();
      if (!name) {
        ungroupedCount++;
        continue;
      }
      const key = name.toLocaleLowerCase("id-ID");
      const existing = counts.get(key);
      if (existing) {
        existing.count++;
      } else {
        counts.set(key, { name, count: 1 });
      }
    }
    if (page.length < ID_PAGE_SIZE) break;
  }

  return { batches: [...counts.values()], ungroupedCount };
});

/** How many of the newest certificates unfiltered issue history reads back. */
const HISTORY_WINDOW = 2000;
/** Safety cap when issue history is filtered so large tenants never pull unbounded rows into memory. */
const HISTORY_FILTERED_CAP = 5000;

/**
 * The organization's issues: certificates grouped by `batch_name` (or by template + date + short
 * gap when unnamed), newest first. Supports backend search & filter by query, template, and batch.
 */
export const listRecentIssues = cache(
  async (
    tenantId: string,
    filters: IssueHistoryFilters = { q: "", template: "", batch: "" },
    limit = 20,
  ): Promise<IssueBatch<CertificateRow>[]> => {
    const [sb, timeZone] = await Promise.all([createSessionServerClient(), getUserTimeZone()]);
    const filtered = Boolean(filters.q || filters.template || filters.batch);
    const maxRows = filtered ? HISTORY_FILTERED_CAP : HISTORY_WINDOW;
    const rows: CertificateRow[] = [];

    for (let offset = 0; rows.length < maxRows; offset += ID_PAGE_SIZE) {
      const end = Math.min(offset + ID_PAGE_SIZE - 1, maxRows - 1);
      const { data, error } = await withFilters(
        sb
          .from("certificates")
          .select(COLUMNS)
          .eq("tenant_id", tenantId)
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .range(offset, end),
        filters,
        timeZone,
      );
      if (error) throw new Error(`Loading recent issues failed: ${error.message}`);
      const page = (data ?? []).map((row) => toRow(row as Record<string, unknown>));
      rows.push(...page);
      if (page.length < ID_PAGE_SIZE) break;
    }

    const batches = groupIssueBatches(rows);
    if (!filtered && rows.length === HISTORY_WINDOW && batches.length > 1) batches.pop();
    return filtered ? batches : batches.slice(0, limit);
  },
);
