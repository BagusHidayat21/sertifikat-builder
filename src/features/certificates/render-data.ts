import { supabaseClient } from "@/lib/supabase/client";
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
  const { data, error } = await supabaseClient
    .from("certificate_render_data")
    .select("certificate_id, data")
    .in("certificate_id", [...certificateIds]);
  if (error || !data) return out;
  for (const row of data) out.set(row.certificate_id as string, row.data as CertificateRenderData);
  return out;
}

let warned = false;

/** Best effort: failing to store render data must never fail the generation that just succeeded. */
export async function saveRenderData(
  certificateId: string,
  tenantId: string | null | undefined,
  data: CertificateRenderData,
): Promise<void> {
  const { error } = await supabaseClient
    .from("certificate_render_data")
    .upsert({ certificate_id: certificateId, tenant_id: tenantId ?? null, data });
  if (error && !warned) {
    warned = true;
    console.warn(
      `[render-data] Not saved (${error.message}). Re-rendering after edits needs the ` +
        "certificate_render_data table (supabase/migrations).",
    );
  }
}
