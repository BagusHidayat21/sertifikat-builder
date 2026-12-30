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

export type PublicCertificateLookup =
  | { kind: "none" }
  | { kind: "single"; certificate: Certificate }
  | { kind: "multiple"; certificates: Certificate[] };

/**
 * Resolves a public identifier against globally-unique `check_number` first, then human
 * `certificate_no` (which is unique per tenant, so multiple tenants may share one).
 */
export const lookupPublicCertificates = cache(
  async (identifier: string): Promise<PublicCertificateLookup> => {
    const term = identifier.trim();
    if (!term) return { kind: "none" };
    const supabase = createPublicServerClient();

    const byCheck = await supabase
      .from("certificates")
      .select(CERT_SELECT_PUBLIC)
      .eq("check_number", term)
      .eq("is_public", true)
      .maybeSingle<Certificate>();
    if (failed(byCheck.error)) {
      throw new Error(`Failed to fetch certificate: ${byCheck.error.message}`);
    }
    if (byCheck.data) return { kind: "single", certificate: byCheck.data };

    const byNo = await supabase
      .from("certificates")
      .select(CERT_SELECT_PUBLIC)
      .eq("certificate_no", term)
      .eq("is_public", true)
      .order("issue_date", { ascending: false })
      .limit(10);
    if (byNo.error) throw new Error(`Failed to fetch certificate: ${byNo.error.message}`);
    const rows = (byNo.data ?? []) as Certificate[];
    if (rows.length === 0) return { kind: "none" };
    if (rows.length === 1) return { kind: "single", certificate: rows[0] };
    return { kind: "multiple", certificates: rows };
  },
);

/** Certificate by its check number or unique certificate number (null when missing or ambiguous). */
export const getPublicCertificate = cache(
  async (identifier: string): Promise<Certificate | null> => {
    const lookup = await lookupPublicCertificates(identifier);
    return lookup.kind === "single" ? lookup.certificate : null;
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
  check_number?: string | null;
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
