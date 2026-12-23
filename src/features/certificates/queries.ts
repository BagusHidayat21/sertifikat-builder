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
  const { data: certByNo, error: errByNo } = await supabaseClient
    .from("certificates")
    .select(CERT_SELECT_PUBLIC)
    .eq("certificate_no", identifier)
    .maybeSingle();
  if (errByNo && errByNo.code !== "PGRST116")
    throw new Error(`Failed to fetch certificate: ${errByNo.message}`);
  if (certByNo) return certByNo;

  const { data: certByCheck, error: errByCheck } = await supabaseClient
    .from("certificates")
    .select(CERT_SELECT_PUBLIC)
    .eq("check_number", identifier)
    .maybeSingle();
  if (errByCheck && errByCheck.code !== "PGRST116")
    throw new Error(`Failed to fetch certificate: ${errByCheck.message}`);
  return certByCheck || null;
}

/**
 * Checks a batch of candidate certificate/check numbers in chunked `.in()` queries and returns
 * those already taken, avoiding 2 per-row SELECTs during bulk generation.
 */
export async function getExistingCertificateNumbers(
  numbers: readonly string[],
): Promise<Set<string>> {
  const unique = [...new Set(numbers.map((n) => n.trim()).filter(Boolean))];
  const taken = new Set<string>();
  if (unique.length === 0) return taken;

  await mapInChunks(unique, POSTGREST_IN_CHUNK, 4, async (part) => {
    const [byNo, byCheck] = await Promise.all([
      supabaseClient.from("certificates").select("certificate_no").in("certificate_no", part),
      supabaseClient.from("certificates").select("check_number").in("check_number", part),
    ]);
    if (byNo.error) throw new Error(`Failed to check certificate numbers: ${byNo.error.message}`);
    if (byCheck.error)
      throw new Error(`Failed to check certificate numbers: ${byCheck.error.message}`);
    for (const row of byNo.data ?? []) {
      if (row.certificate_no) taken.add(row.certificate_no as string);
    }
    for (const row of byCheck.data ?? []) {
      if (row.check_number) taken.add(row.check_number as string);
    }
  });

  return taken;
}
