import { supabaseClient } from "@/lib/supabase/client";
import { mapInChunks, POSTGREST_IN_CHUNK } from "@/lib/utils/chunk";
import type { CertificateRenderData } from "./types";

/**
 * Render data lives in its own table (certificate_render_data) that only tenant members can read: unlike
 * `certificates`, it is not public. A missing table or row simply means "cannot re-render".
 */
export async function getRenderData(certificateId: string): Promise<CertificateRenderData | null> {
  const { data, error } = await supabaseClient
    .from("certificate_render_data")
    .select("data")
    .eq("certificate_id", certificateId)
    .maybeSingle();
  if (error || !data) return null;
  return data.data as CertificateRenderData;
}

/** Render data of many certificates at once, by certificate id (missing ones are left out). */
export async function getRenderDataMany(
  certificateIds: readonly string[],
): Promise<Map<string, CertificateRenderData>> {
  const out = new Map<string, CertificateRenderData>();
  if (certificateIds.length === 0) return out;
  const uniqueIds = [...new Set(certificateIds)];
  const chunks = await mapInChunks(uniqueIds, POSTGREST_IN_CHUNK, 4, async (part) => {
    let lastError: { code?: string; message: string } | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data, error } = await supabaseClient
        .from("certificate_render_data")
        .select("certificate_id, data")
        .in("certificate_id", part);
      if (!error) return data ?? [];
      if (error.code === "42P01" || error.code === "PGRST205") return [];
      lastError = error;
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
    }
    throw new Error(
      `Failed to fetch certificate render data: ${lastError?.message ?? "Unknown error"}`,
    );
  });
  for (const rows of chunks) {
    for (const row of rows) {
      out.set(row.certificate_id as string, row.data as CertificateRenderData);
    }
  }
  return out;
}

let warned = false;

export interface RenderDataEntry {
  certificateId: string;
  tenantId: string | null | undefined;
  data: CertificateRenderData;
}

const RENDER_DATA_UPSERT_CHUNK = 50;

function warnRenderDataOnce(message: string) {
  if (warned) return;
  warned = true;
  console.warn(
    `[render-data] Not saved (${message}). Re-rendering after edits needs the ` +
      "certificate_render_data table (supabase/migrations).",
  );
}

/** Best effort: failing to store render data must never fail the generation that just succeeded. */
export async function saveRenderData(
  certificateId: string,
  tenantId: string | null | undefined,
  data: CertificateRenderData,
): Promise<void> {
  const { error } = await supabaseClient
    .from("certificate_render_data")
    .upsert({ certificate_id: certificateId, tenant_id: tenantId ?? null, data });
  if (error) warnRenderDataOnce(error.message);
}

/** Best-effort batched upsert for bulk generation (chunks of 50 rows). */
export async function saveRenderDataMany(entries: readonly RenderDataEntry[]): Promise<void> {
  if (entries.length === 0) return;
  await mapInChunks(entries, RENDER_DATA_UPSERT_CHUNK, 2, async (part) => {
    const rows = part.map((entry) => ({
      certificate_id: entry.certificateId,
      tenant_id: entry.tenantId ?? null,
      data: entry.data,
    }));
    const { error } = await supabaseClient.from("certificate_render_data").upsert(rows);
    if (error) warnRenderDataOnce(error.message);
  });
}

export interface RenderDataBuffer {
  push: (entry: RenderDataEntry) => void;
  flushIfNeeded: () => Promise<void>;
  flush: () => Promise<void>;
}

/** Buffers `certificate_render_data` writes during bulk jobs and flushes them in chunks. */
export function createRenderDataBuffer(flushSize = RENDER_DATA_UPSERT_CHUNK): RenderDataBuffer {
  const pending: RenderDataEntry[] = [];
  const flush = async () => {
    if (pending.length === 0) return;
    await saveRenderDataMany(pending.splice(0, pending.length));
  };
  return {
    push: (entry) => {
      pending.push(entry);
    },
    flushIfNeeded: async () => {
      if (pending.length >= flushSize) await flush();
    },
    flush,
  };
}
