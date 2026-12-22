"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { organizationForAction } from "@/lib/auth/session";
import { createSessionServerClient } from "@/lib/supabase/server";
import { mapInChunks, POSTGREST_IN_CHUNK } from "@/lib/utils/chunk";
import type { ExportableRecipient } from "../recipients-utils";
import { mapRecipientRow, RECIPIENT_ROW_COLUMNS, recipientSearchOrFilter } from "../server-queries";

const idSchema = z.uuid();
const MAX_BULK_RECIPIENTS = 5000;
const PAGE_CHUNK = 1000;

/** Deletes many recipients at once. Owners and managers only; chunked to keep PostgREST URLs short. */
export async function deleteRecipientsBulk(
  slug: string,
  ids: string[],
): Promise<{ ok: boolean; deleted: number }> {
  const organization = await organizationForAction(slug, ["owner", "manager"]);
  const parsed = z.array(idSchema).min(1).max(MAX_BULK_RECIPIENTS).safeParse(ids);
  if (!organization || !parsed.success) return { ok: false, deleted: 0 };

  const unique = [...new Set(parsed.data)];
  const sb = await createSessionServerClient();

  try {
    const counts = await mapInChunks(unique, POSTGREST_IN_CHUNK, 4, async (chunk) => {
      const { data, error } = await sb
        .from("members")
        .delete()
        .eq("tenant_id", organization.id)
        .in("id", chunk)
        .select("id");
      if (error) throw new Error(error.message);
      return data?.length ?? 0;
    });
    const deleted = counts.reduce((sum, count) => sum + count, 0);
    refresh();
    return { ok: true, deleted };
  } catch (error) {
    console.error("[members] bulk delete failed:", error);
    refresh();
    return { ok: false, deleted: 0 };
  }
}

/** Returns every recipient ID matching `q` across all pages (up to MAX_BULK_RECIPIENTS). */
export async function listMatchingRecipientIds(
  slug: string,
  q: string,
): Promise<{ ok: boolean; ids: string[] }> {
  const organization = await organizationForAction(slug);
  if (!organization) return { ok: false, ids: [] };

  const sb = await createSessionServerClient();
  const orFilter = recipientSearchOrFilter(q);
  const ids: string[] = [];

  for (let offset = 0; offset < MAX_BULK_RECIPIENTS; offset += PAGE_CHUNK) {
    let query = sb
      .from("members")
      .select("id")
      .eq("tenant_id", organization.id)
      .order("created_at", { ascending: false })
      .range(offset, offset + PAGE_CHUNK - 1);
    if (orFilter) query = query.or(orFilter);
    const { data, error } = await query;
    if (error) {
      console.error("[members] list ids failed:", error.message);
      return { ok: false, ids: [] };
    }
    for (const row of data ?? []) ids.push(row.id as string);
    if (!data || data.length < PAGE_CHUNK) break;
  }

  return { ok: true, ids };
}

/** Fetches recipients for Excel export — either specific selected IDs or all matching `q`. */
export async function exportRecipients(
  slug: string,
  options: { ids?: string[]; q?: string },
): Promise<{ ok: boolean; rows: ExportableRecipient[] }> {
  const organization = await organizationForAction(slug);
  if (!organization) return { ok: false, rows: [] };

  const sb = await createSessionServerClient();

  if (options.ids && options.ids.length > 0) {
    const parsed = z.array(idSchema).min(1).max(MAX_BULK_RECIPIENTS).safeParse(options.ids);
    if (!parsed.success) return { ok: false, rows: [] };
    const unique = [...new Set(parsed.data)];
    try {
      const batches = await mapInChunks(unique, POSTGREST_IN_CHUNK, 4, async (chunk) => {
        const { data, error } = await sb
          .from("members")
          .select(RECIPIENT_ROW_COLUMNS)
          .eq("tenant_id", organization.id)
          .in("id", chunk);
        if (error) throw new Error(error.message);
        return (data ?? []).map((row) =>
          mapRecipientRow(row as unknown as Record<string, unknown>),
        );
      });
      return { ok: true, rows: batches.flat() };
    } catch (error) {
      console.error("[members] export by ids failed:", error);
      return { ok: false, rows: [] };
    }
  }

  const orFilter = recipientSearchOrFilter(options.q ?? "");
  const rows: ExportableRecipient[] = [];
  for (let offset = 0; offset < MAX_BULK_RECIPIENTS; offset += PAGE_CHUNK) {
    let query = sb
      .from("members")
      .select(RECIPIENT_ROW_COLUMNS)
      .eq("tenant_id", organization.id)
      .order("created_at", { ascending: false })
      .range(offset, offset + PAGE_CHUNK - 1);
    if (orFilter) query = query.or(orFilter);
    const { data, error } = await query;
    if (error) {
      console.error("[members] export query failed:", error.message);
      return { ok: false, rows: [] };
    }
    for (const row of data ?? []) {
      rows.push(mapRecipientRow(row as unknown as Record<string, unknown>));
    }
    if (!data || data.length < PAGE_CHUNK) break;
  }

  return { ok: true, rows };
}
