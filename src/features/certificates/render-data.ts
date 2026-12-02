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
