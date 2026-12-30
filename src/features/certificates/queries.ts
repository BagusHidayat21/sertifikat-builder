import { supabaseClient } from "@/lib/supabase/client";
import { mapInChunks, POSTGREST_IN_CHUNK } from "@/lib/utils/chunk";
import type { Certificate } from "./types";
import { CERT_SELECT, CERT_SELECT_FULL, CERT_SELECT_PUBLIC } from "./selects";

// ─── Read queries ────────────────────────────────────────────────────────────

export async function getCertificate(id: string): Promise<Certificate | null> {
  const { data, error } = await supabaseClient
    .from("certificates")
    .select(CERT_SELECT_FULL)
    .eq("id", id)
    .single();
  if (error) {
    if (error.code === "PGRST116") return null;
    throw new Error(`Failed to fetch certificate: ${error.message}`);
  }
  return data;
}

/** The certificates of a print job, in the order asked (RLS: the viewer's organizations only). */
export async function getCertificatesByIds(ids: readonly string[]): Promise<Certificate[]> {
  if (ids.length === 0) return [];
  const uniqueIds = [...new Set(ids)];
  const chunks = await mapInChunks(uniqueIds, POSTGREST_IN_CHUNK, 4, async (part) => {
    let lastError: { message: string } | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data, error } = await supabaseClient
        .from("certificates")
        .select(CERT_SELECT)
        .in("id", part);
      if (!error) return (data ?? []) as Certificate[];
      lastError = error;
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
    }
    throw new Error(`Failed to fetch certificates: ${lastError?.message ?? "Unknown error"}`);
  });
  const byId = new Map<string, Certificate>();
  for (const rows of chunks) {
    for (const row of rows) byId.set(row.id, row);
  }
  return ids.map((id) => byId.get(id)).filter((row): row is Certificate => Boolean(row));
}

export async function getCertificateByNumber(identifier: string): Promise<Certificate | null> {
  const { data: certByCheck, error: errByCheck } = await supabaseClient
    .from("certificates")
    .select(CERT_SELECT_PUBLIC)
    .eq("check_number", identifier)
    .maybeSingle();
  if (errByCheck && errByCheck.code !== "PGRST116")
    throw new Error(`Failed to fetch certificate: ${errByCheck.message}`);
  if (certByCheck) return certByCheck;

  const { data: certByNo, error: errByNo } = await supabaseClient
    .from("certificates")
    .select(CERT_SELECT_PUBLIC)
    .eq("certificate_no", identifier)
    .maybeSingle();
  if (errByNo && errByNo.code !== "PGRST116")
    throw new Error(`Failed to fetch certificate: ${errByNo.message}`);
  return certByNo || null;
}

/** Checks whether a certificate number already exists inside a single tenant. */
export async function hasTenantCertificateNumber(
  tenantId: string,
  certificateNo: string,
): Promise<boolean> {
  const { data, error } = await supabaseClient
    .from("certificates")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("certificate_no", certificateNo)
    .limit(1);
  if (error) throw new Error(`Failed to check certificate number: ${error.message}`);
  return Boolean(data && data.length > 0);
}

/**
 * Checks a batch of candidate certificate numbers inside a single tenant using chunked `.in()`
 * queries, returning those already taken without colliding against other tenants.
 */
export async function getExistingCertificateNumbers(
  tenantId: string,
  numbers: readonly string[],
): Promise<Set<string>> {
  const unique = [...new Set(numbers.map((n) => n.trim()).filter(Boolean))];
  const taken = new Set<string>();
  if (!tenantId || unique.length === 0) return taken;

  await mapInChunks(unique, POSTGREST_IN_CHUNK, 4, async (part) => {
    const { data, error } = await supabaseClient
      .from("certificates")
      .select("certificate_no")
      .eq("tenant_id", tenantId)
      .in("certificate_no", part);
    if (error) throw new Error(`Failed to check certificate numbers: ${error.message}`);
    for (const row of data ?? []) {
      if (row.certificate_no) taken.add(row.certificate_no as string);
    }
  });

  return taken;
}
