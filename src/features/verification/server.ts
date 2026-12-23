import "server-only";

import { cache } from "react";
import { createPublicServerClient, createSessionServerClient } from "@/lib/supabase/server";
import type { Certificate } from "@/features/certificates";
import { CERT_SELECT_PUBLIC } from "@/features/certificates/selects";

/**
 * Data Access Layer for the public verification pages (/cek, /certificate, /c).
 *
 * Server only. Import it from Server Components (page.tsx, layout.tsx, generateMetadata) and never
 * re-export it from index.ts. Each function is wrapped in React cache() so generateMetadata and the
 * page share one database round trip per request.
 *
 * The queries mirror getCertificateByNumber / getCertificateByXID / getCertificateByPublicId in
 * features/certificates/queries.ts and use the same public column list (no member personal data).
 */

// PostgREST "more than one row" from maybeSingle(): treated as not found, like the browser queries.
const MULTIPLE_ROWS = "PGRST116";

type QueryError = { code?: string; message: string };

function failed(error: QueryError | null): error is QueryError {
  return !!error && error.code !== MULTIPLE_ROWS;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Certificate by its certificate number, falling back to its check number. */
export const getPublicCertificate = cache(
  async (identifier: string): Promise<Certificate | null> => {
    if (!identifier) return null;
    const supabase = createPublicServerClient();

    const byNo = await supabase
      .from("certificates")
      .select(CERT_SELECT_PUBLIC)
      .eq("certificate_no", identifier)
      .maybeSingle<Certificate>();
    if (failed(byNo.error)) throw new Error(`Failed to fetch certificate: ${byNo.error.message}`);
    if (byNo.data) return byNo.data;

    const byCheck = await supabase
      .from("certificates")
      .select(CERT_SELECT_PUBLIC)
      .eq("check_number", identifier)
      .maybeSingle<Certificate>();
    if (failed(byCheck.error))
      throw new Error(`Failed to fetch certificate: ${byCheck.error.message}`);
    return byCheck.data ?? null;
  },
);

/**
 * Public certificate behind a short link /c/{id}: the legacy UUID public_id or the compact XID.
 * Only certificates marked is_public are returned.
 */
export const getPublicCertificateByShortId = cache(
  async (id: string): Promise<Certificate | null> => {
    if (!id) return null;
    const column = UUID_PATTERN.test(id) ? "public_id" : "xid";
    const { data, error } = await createPublicServerClient()
      .from("certificates")
      .select(CERT_SELECT_PUBLIC)
      .eq(column, id)
      .eq("is_public", true)
      .maybeSingle<Certificate>();
    if (failed(error)) throw new Error(`Failed to fetch certificate: ${error.message}`);
    return data ?? null;
  },
);

export interface MyCertificate {
  id: string;
  certificate_no: string;
  name: string;
  category: string | null;
  issue_date: string;
  expired_date: string | null;
  is_public: boolean;
  certificate_image_url: string | null;
  certificate_thumbnail_url: string | null;
  pdf_url: string | null;
  tenant_name: string | null;
  template_name: string | null;
  updated_at: string | null;
}

export interface MyCertificatesResult {
  items: MyCertificate[];
  error: boolean;
}

/**
 * Loads certificates issued to the signed-in caller's CONFIRMED email address across all
 * organizations via the `list_my_certificates()` SECURITY DEFINER RPC.
 * Returns `{ items, error }` so the UI can show an honest retry state instead of a fake empty list.
 */
export const listMyCertificates = cache(async (): Promise<MyCertificatesResult> => {
  const sb = await createSessionServerClient();
  const { data, error } = await sb.rpc("list_my_certificates");
  if (error) {
    console.error("[my-certificates] RPC failed:", error.message);
    return { items: [], error: true };
  }
  return { items: Array.isArray(data) ? (data as MyCertificate[]) : [], error: false };
});
