import "server-only";

import { cache } from "react";
import { createPublicServerClient } from "@/lib/supabase/server";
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
