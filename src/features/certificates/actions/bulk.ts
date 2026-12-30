"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { orgHref } from "@/components/app/nav";
import { imageSrc } from "@/features/verification";
import { organizationForAction } from "@/lib/auth/session";
import { createSessionServerClient } from "@/lib/supabase/server";
import { mapInChunks, POSTGREST_IN_CHUNK } from "@/lib/utils/chunk";
import { getSiteUrl } from "@/lib/utils/site-url";
import type { ExportableCertificate } from "../export-rows";
import { listCertificateIds } from "../server";

const matchingIdsSchema = z.object({
  q: z.string().max(200).default(""),
  template: z.string().max(100).default(""),
  status: z.enum(["", "valid", "expired"]).default(""),
  retention: z.enum(["", "active", "expiring_soon", "grace_period", "archived"]).default(""),
  email: z.enum(["", "sent", "unsent"]).default(""),
  dateFrom: z
    .string()
    .regex(/^$|^\d{4}-\d{2}-\d{2}$/)
    .default(""),
  dateTo: z
    .string()
    .regex(/^$|^\d{4}-\d{2}-\d{2}$/)
    .default(""),
  batch: z.string().max(120).default(""),
});

/**
 * Fetches every certificate id matching the current list search and filters (paginated across
 * all rows with no 1,000-row cap). Owners and managers only (matches print-version access).
 */
export async function listMatchingCertificateIds(
  slug: string,
  rawFilters: unknown,
): Promise<{ ok: boolean; ids: string[] }> {
  const organization = await organizationForAction(slug, ["owner", "manager"]);
  if (!organization) return { ok: false, ids: [] };

  const parsed = matchingIdsSchema.safeParse(rawFilters);
  if (!parsed.success) return { ok: false, ids: [] };

  try {
    const ids = await listCertificateIds(organization.id, { ...parsed.data, page: 1 });
    return { ok: true, ids };
  } catch (err) {
    console.error("[certificates] listMatchingCertificateIds failed:", err);
    return { ok: false, ids: [] };
  }
}

const renameBatchSchema = z.object({
  certificateIds: z.array(z.uuid()).min(1),
  batchName: z.string().trim().max(120),
});

/**
 * Assigns or renames `batch_name` for a set of certificates in the active organization (empty
 * string clears the group name). Owners and managers only.
 */
export async function renameCertificateBatch(
  slug: string,
  rawInput: unknown,
): Promise<{ ok: boolean; updated: number }> {
  const organization = await organizationForAction(slug, ["owner", "manager"]);
  if (!organization) return { ok: false, updated: 0 };

  const parsed = renameBatchSchema.safeParse(rawInput);
  if (!parsed.success) return { ok: false, updated: 0 };

  const uniqueIds = [...new Set(parsed.data.certificateIds)];
  const nextName = parsed.data.batchName || null;

  try {
    const sb = await createSessionServerClient();
    await mapInChunks(uniqueIds, POSTGREST_IN_CHUNK, 4, async (chunk) => {
      const { error } = await sb
        .from("certificates")
        .update({ batch_name: nextName })
        .eq("tenant_id", organization.id)
        .in("id", chunk);
      if (error) throw new Error(error.message);
    });
    revalidatePath(orgHref(organization.slug, "certificates"));
    revalidatePath(orgHref(organization.slug, "issuance"));
    return { ok: true, updated: uniqueIds.length };
  } catch (err) {
    console.error("[certificates] renameCertificateBatch failed:", err);
    return { ok: false, updated: 0 };
  }
}

const bulkFetchSchema = z.array(z.uuid()).min(1).max(2000);

/**
 * Fetches certificate details (with recipient email & template name) for a selected set of IDs
 * in the active organization, used by Excel recap export and bulk email sending.
 */
export async function fetchCertificatesForBulkAction(
  slug: string,
  rawIds: unknown,
): Promise<{ ok: boolean; origin: string; rows: ExportableCertificate[] }> {
  const organization = await organizationForAction(slug);
  if (!organization) return { ok: false, origin: "", rows: [] };

  const parsed = bulkFetchSchema.safeParse(rawIds);
  if (!parsed.success) return { ok: false, origin: "", rows: [] };

  const uniqueIds = [...new Set(parsed.data)];
  try {
    const sb = await createSessionServerClient();
    const chunks = await mapInChunks(uniqueIds, POSTGREST_IN_CHUNK, 4, async (chunk) => {
      const { data, error } = await sb
        .from("certificates")
        .select(
          "id, certificate_no, name, batch_name, category, issue_date, expired_date, certificate_image_url, score_image_url, xid, updated_at, members(email), templates(name)",
        )
        .eq("tenant_id", organization.id)
        .in("id", chunk);
      if (error) throw new Error(error.message);
      return (data ?? []) as Record<string, unknown>[];
    });

    const rows: ExportableCertificate[] = chunks
      .flat()
      .map((row) => {
        const member = row.members as { email: string | null } | null;
        const template = row.templates as { name: string } | null;
        const updatedAt = (row.updated_at as string | null) ?? null;
        return {
          id: row.id as string,
          certificateNo: row.certificate_no as string,
          name: row.name as string,
          email: member?.email ?? null,
          templateName: template?.name ?? null,
          batchName: (row.batch_name as string | null) ?? null,
          category: (row.category as string | null) ?? null,
          issueDate: row.issue_date as string,
          expiredDate: (row.expired_date as string | null) ?? null,
          imageUrl: imageSrc((row.certificate_image_url as string | null) ?? null, updatedAt),
          scoreImageUrl: imageSrc((row.score_image_url as string | null) ?? null, updatedAt),
          xid: (row.xid as string | null) ?? null,
        };
      })
      .sort((a, b) => a.certificateNo.localeCompare(b.certificateNo, "id", { numeric: true }));

    return { ok: true, origin: getSiteUrl(), rows };
  } catch (err) {
    console.error("[certificates] fetchCertificatesForBulkAction failed:", err);
    return { ok: false, origin: "", rows: [] };
  }
}

const cleanupMembersSchema = z.array(z.uuid()).min(1).max(2000);

/**
 * Deletes members from `members` if and only if they belong to the active organization and are
 * no longer referenced by any certificate. Owners and managers only.
 */
export async function cleanupOrphanBatchMembers(
  slug: string,
  rawMemberIds: unknown,
): Promise<{ ok: boolean; deleted: number }> {
  const organization = await organizationForAction(slug, ["owner", "manager"]);
  if (!organization) return { ok: false, deleted: 0 };

  const parsed = cleanupMembersSchema.safeParse(rawMemberIds);
  if (!parsed.success) return { ok: false, deleted: 0 };

  const uniqueIds = [...new Set(parsed.data)];
  try {
    const sb = await createSessionServerClient();
    const usedChunks = await mapInChunks(uniqueIds, POSTGREST_IN_CHUNK, 4, async (chunk) => {
      const { data, error } = await sb
        .from("certificates")
        .select("member_id")
        .eq("tenant_id", organization.id)
        .in("member_id", chunk);
      if (error) throw new Error(error.message);
      return (data ?? [])
        .map((row) => row.member_id)
        .filter((value): value is string => typeof value === "string");
    });
    const stillUsed = new Set(usedChunks.flat());

    const orphanIds = uniqueIds.filter((id) => !stillUsed.has(id));
    if (orphanIds.length === 0) return { ok: true, deleted: 0 };

    const deletedCounts = await mapInChunks(orphanIds, POSTGREST_IN_CHUNK, 4, async (chunk) => {
      const { data, error } = await sb
        .from("members")
        .delete()
        .eq("tenant_id", organization.id)
        .in("id", chunk)
        .select("id");
      if (error) throw new Error(error.message);
      return data?.length ?? 0;
    });
    const deleted = deletedCounts.reduce((sum, count) => sum + count, 0);

    revalidatePath(orgHref(organization.slug, "recipients"));
    return { ok: true, deleted };
  } catch (err) {
    console.error("[certificates] cleanupOrphanBatchMembers failed:", err);
    return { ok: false, deleted: 0 };
  }
}

const renewRetentionSchema = z.object({
  certificateIds: z.array(z.uuid()).min(1).max(500),
});

export interface RenewRetentionResult {
  ok: boolean;
  renewedCount: number;
  totalCostMinor: number;
  balanceAfterMinor: number;
  currency: string;
  error?: string;
}

/**
 * Atomically renews 10-year storage retention for selected certificates in the active
 * organization via `public.renew_certificate_retention` RPC.
 */
export async function renewCertificatesRetention(
  slug: string,
  rawInput: unknown,
): Promise<RenewRetentionResult> {
  const organization = await organizationForAction(slug, ["owner", "manager", "staff"]);
  if (!organization) {
    return { ok: false, renewedCount: 0, totalCostMinor: 0, balanceAfterMinor: 0, currency: "", error: "FORBIDDEN" };
  }

  const parsed = renewRetentionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, renewedCount: 0, totalCostMinor: 0, balanceAfterMinor: 0, currency: "", error: "INVALID_INPUT" };
  }

  const uniqueIds = [...new Set(parsed.data.certificateIds)];
  try {
    const sb = await createSessionServerClient();
    const { data, error } = await sb.rpc("renew_certificate_retention", {
      p_tenant_id: organization.id,
      p_certificate_ids: uniqueIds,
    });

    if (error) {
      const code = error.message.includes("INSUFFICIENT_CREDITS")
        ? "INSUFFICIENT_CREDITS"
        : "RENEWAL_FAILED";
      console.error("[certificates] renewCertificatesRetention failed:", error.message);
      return { ok: false, renewedCount: 0, totalCostMinor: 0, balanceAfterMinor: 0, currency: "", error: code };
    }

    const row = (Array.isArray(data) ? data[0] : data) as
      | {
          renewed_count?: number;
          total_cost_minor?: number;
          balance_after_minor?: number;
          currency?: string;
        }
      | undefined;

    revalidatePath(orgHref(organization.slug, "certificates"));
    revalidatePath(orgHref(organization.slug, "billing"));
    return {
      ok: true,
      renewedCount: Number(row?.renewed_count ?? uniqueIds.length),
      totalCostMinor: Number(row?.total_cost_minor ?? 0),
      balanceAfterMinor: Number(row?.balance_after_minor ?? 0),
      currency: String(row?.currency ?? ""),
    };
  } catch (err) {
    console.error("[certificates] renewCertificatesRetention unexpected error:", err);
    return { ok: false, renewedCount: 0, totalCostMinor: 0, balanceAfterMinor: 0, currency: "", error: "RENEWAL_FAILED" };
  }
}
