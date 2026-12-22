"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { orgHref } from "@/components/app/nav";
import { saveIssuedRecipients } from "@/features/members";
import { imageSrc } from "@/features/verification";
import { organizationForAction } from "@/lib/auth/session";
import { createSessionServerClient } from "@/lib/supabase/server";
import { chunkArray, mapInChunks, POSTGREST_IN_CHUNK } from "@/lib/utils/chunk";
import { getSiteUrl } from "@/lib/utils/site-url";
import type { ExportableCertificate } from "./export-rows";
import { checkRows, resolveRowSelection, rowsAt } from "./row-range";
import { listCertificateIds } from "./server";

const MAX_SHEET_ROWS = 2000;
const RECIPIENT_COLUMNS = ["name", "email", "organization", "phone", "job", "address", "city"];

const selectionSchema = z.object({
  mode: z.enum(["all", "range", "pick"]),
  from: z.string().max(32),
  to: z.string().max(32),
  pick: z.string().max(2000),
});

const targetSchema = z.object({
  id: z.string().min(1).max(100),
  label: z.string().max(200),
  required: z.boolean(),
  date: z.boolean().optional(),
});

const prepareSchema = z.object({
  rows: z.array(z.record(z.string(), z.string())).min(1).max(MAX_SHEET_ROWS),
  selection: selectionSchema,
  mapping: z.record(z.string(), z.string()),
  targets: z.array(targetSchema).max(200),
  firstRow: z.number().int().min(1).max(10).default(2),
});

export interface PrepareSheetIssuanceResult {
  ok: boolean;
  error?: "forbidden" | "invalidInput" | "invalidSelection" | "rowProblems";
  /** Validated 1-based data row numbers chosen on the server. */
  indices: number[];
  /** Server-filtered raw sheet rows corresponding to `indices`. */
  rows: Record<string, string>[];
  /** Saved/matched member IDs aligned with `rows`, or empty if member persistence skipped. */
  memberIds: Array<string | null>;
  recipientsSaved: boolean;
}

/**
 * Re-validates the chosen row selection (all / contiguous range / specific comma-separated picks)
 * on the server, filters the sheet rows server-side, checks the filtered rows for blocking data
 * problems, and persists only the chosen recipients for the active organization.
 */
export async function prepareSheetIssuance(
  slug: string,
  input: unknown,
): Promise<PrepareSheetIssuanceResult> {
  const organization = await organizationForAction(slug);
  if (!organization) {
    return {
      ok: false,
      error: "forbidden",
      indices: [],
      rows: [],
      memberIds: [],
      recipientsSaved: false,
    };
  }

  const parsed = prepareSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "invalidInput",
      indices: [],
      rows: [],
      memberIds: [],
      recipientsSaved: false,
    };
  }

  const { rows, selection, mapping, targets, firstRow } = parsed.data;
  const resolved = resolveRowSelection(selection, rows.length);
  if (!resolved.ok) {
    return {
      ok: false,
      error: "invalidSelection",
      indices: [],
      rows: [],
      memberIds: [],
      recipientsSaved: false,
    };
  }

  const chosenRows = rowsAt(rows, resolved.indices);
  const problems = checkRows(chosenRows, mapping, targets, firstRow, resolved.indices);
  if (problems.length > 0) {
    return {
      ok: false,
      error: "rowProblems",
      indices: resolved.indices,
      rows: [],
      memberIds: [],
      recipientsSaved: false,
    };
  }

  // Persist only the server-validated, server-filtered rows as organization recipients.
  const recipientPayload = chosenRows.map((row) =>
    Object.fromEntries(
      RECIPIENT_COLUMNS.map((column) => {
        const mappedCol = mapping[column];
        const raw = mappedCol ? row[mappedCol] : row[column];
        return [column, String(raw ?? "")];
      }),
    ),
  );

  let memberIds: Array<string | null> = chosenRows.map(() => null);
  let recipientsSaved = false;
  try {
    const saved = await saveIssuedRecipients(slug, recipientPayload);
    if (saved.ok) {
      memberIds = saved.ids;
      recipientsSaved = true;
    }
  } catch (err) {
    console.error("[certificates] prepareSheetIssuance recipient save failed:", err);
  }

  return {
    ok: true,
    indices: resolved.indices,
    rows: chosenRows,
    memberIds,
    recipientsSaved,
  };
}

const matchingIdsSchema = z.object({
  q: z.string().max(200).default(""),
  template: z.string().max(100).default(""),
  status: z.enum(["", "valid", "expired"]).default(""),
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
    for (const chunk of chunkArray(uniqueIds, 100)) {
      const { error } = await sb
        .from("certificates")
        .update({ batch_name: nextName })
        .eq("tenant_id", organization.id)
        .in("id", chunk);
      if (error) throw new Error(error.message);
    }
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
    const stillUsed = new Set<string>();
    for (const chunk of chunkArray(uniqueIds, POSTGREST_IN_CHUNK)) {
      const { data, error } = await sb
        .from("certificates")
        .select("member_id")
        .eq("tenant_id", organization.id)
        .in("member_id", chunk);
      if (error) throw new Error(error.message);
      for (const row of data ?? []) {
        if (typeof row.member_id === "string") stillUsed.add(row.member_id);
      }
    }

    const orphanIds = uniqueIds.filter((id) => !stillUsed.has(id));
    if (orphanIds.length === 0) return { ok: true, deleted: 0 };

    let deleted = 0;
    for (const chunk of chunkArray(orphanIds, POSTGREST_IN_CHUNK)) {
      const { data, error } = await sb
        .from("members")
        .delete()
        .eq("tenant_id", organization.id)
        .in("id", chunk)
        .select("id");
      if (error) throw new Error(error.message);
      deleted += data?.length ?? 0;
    }

    revalidatePath(orgHref(organization.slug, "recipients"));
    return { ok: true, deleted };
  } catch (err) {
    console.error("[certificates] cleanupOrphanBatchMembers failed:", err);
    return { ok: false, deleted: 0 };
  }
}

const duplicateNumbersSchema = z.array(z.string().trim().min(1).max(200)).max(2000);

/**
 * Pre-flight check before issuing: returns any certificate numbers from the uploaded sheet that
 * already exist in this organization.
 */
export async function checkDuplicateCertificateNumbers(
  slug: string,
  rawNumbers: unknown,
): Promise<{ ok: boolean; duplicates: string[] }> {
  const organization = await organizationForAction(slug);
  if (!organization) return { ok: false, duplicates: [] };

  const parsed = duplicateNumbersSchema.safeParse(rawNumbers);
  if (!parsed.success) return { ok: false, duplicates: [] };

  const unique = [...new Set(parsed.data)];
  if (unique.length === 0) return { ok: true, duplicates: [] };

  try {
    const sb = await createSessionServerClient();
    const duplicates = new Set<string>();
    for (const chunk of chunkArray(unique, POSTGREST_IN_CHUNK)) {
      const { data, error } = await sb
        .from("certificates")
        .select("certificate_no")
        .eq("tenant_id", organization.id)
        .in("certificate_no", chunk);
      if (error) throw new Error(error.message);
      for (const row of data ?? []) {
        if (typeof row.certificate_no === "string") duplicates.add(row.certificate_no);
      }
    }
    return { ok: true, duplicates: [...duplicates] };
  } catch (err) {
    console.error("[certificates] checkDuplicateCertificateNumbers failed:", err);
    return { ok: false, duplicates: [] };
  }
}
