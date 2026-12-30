import { getClientUser, supabaseClient } from "@/lib/supabase/client";
import { generateXID } from "@/lib/utils/generate-xid";
import type { TenantRole } from "@/features/tenants";
import {
  allocateAtomicNumber,
  defaultCertificateScope,
  deriveTenantCodeFromName,
  formatDatePrefix,
  formatDefaultCertificateNo,
  normalizeTenantCode,
  parseLegacySequence,
} from "./default-numbering";

// ─── ID / Number generators ──────────────────────────────────────────────────

export function generatePublicId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export { generateXID };

async function rpcNextSeq(scope: string): Promise<number | null> {
  const { data, error } = await supabaseClient.rpc("next_certificate_seq", { p_scope: scope });
  if (error || typeof data !== "number") return null;
  return data;
}

/**
 * Reserves `count` contiguous sequence numbers atomically in Postgres using
 * `allocate_certificate_seq_batch`, falling back to sequential RPC calls on pre-migration DBs.
 */
export async function allocateSequenceBatch(
  scope: string,
  count: number,
): Promise<{ firstSeq: number; lastSeq: number } | null> {
  if (count < 1) return null;
  const { data, error } = await supabaseClient.rpc("allocate_certificate_seq_batch", {
    p_scope: scope,
    p_count: count,
  });
  if (error) return null;
  const row = Array.isArray(data) ? data[0] : data;
  if (
    row &&
    typeof row.first_seq === "number" &&
    typeof row.last_seq === "number" &&
    row.last_seq >= row.first_seq
  ) {
    return { firstSeq: row.first_seq, lastSeq: row.last_seq };
  }
  return null;
}

/** Reads a tenant's unique certificate prefix code (`tenants.code`), falling back cleanly if missing. */
export async function getTenantCertificateCode(
  tenantId: string | null | undefined,
): Promise<string | null> {
  if (!tenantId) return null;
  const { data, error } = await supabaseClient
    .from("tenants")
    .select("code, name")
    .eq("id", tenantId)
    .maybeSingle();
  if (error || !data) return null;
  const rawCode = typeof data.code === "string" ? normalizeTenantCode(data.code) : "";
  if (rawCode.length >= 2) return rawCode;
  const name = typeof data.name === "string" ? data.name : "";
  return name ? deriveTenantCodeFromName(name) : null;
}

export async function generateCertificateNumber(
  date?: Date,
  tenant?: { id?: string | null; code?: string | null },
): Promise<string> {
  const targetDate = date || new Date();
  const prefix = formatDatePrefix(targetDate);
  const tenantId = tenant?.id ?? null;
  let tenantCode = tenant?.code ? normalizeTenantCode(tenant.code) : null;
  if (!tenantCode && tenantId) {
    tenantCode = await getTenantCertificateCode(tenantId);
  }
  const scope = defaultCertificateScope(prefix, tenantId);
  const likePrefix = tenantCode ? `${tenantCode}-${prefix}-` : prefix;

  return allocateAtomicNumber(scope, {
    nextSeq: rpcNextSeq,
    exists: async (candidate) => {
      let query = supabaseClient.from("certificates").select("id").eq("certificate_no", candidate);
      if (tenantId) query = query.eq("tenant_id", tenantId);
      const { data } = await query.limit(1);
      return Boolean(data && data.length > 0);
    },
    legacyMaxSeq: async () => {
      let query = supabaseClient
        .from("certificates")
        .select("certificate_no")
        .like("certificate_no", `${likePrefix}%`);
      if (tenantId) query = query.eq("tenant_id", tenantId);
      const { data, error } = await query.order("certificate_no", { ascending: false }).limit(1);
      if (error || !data || data.length === 0) return 0;
      return parseLegacySequence(data[0].certificate_no, prefix, tenantCode);
    },
    format: (seq) => formatDefaultCertificateNo(prefix, seq, tenantCode),
  });
}

// ─── Tenant role guard (internal, used by mutations) ────────────────────────

export async function getCurrentUserTenantRoleForCertificate(
  tenantId: string | null | undefined,
): Promise<TenantRole | null> {
  if (!tenantId) return null;

  const user = await getClientUser();
  const userId = user?.id;
  if (!userId) return null;

  const { data, error } = await supabaseClient
    .from("tenant_members")
    .select("role, status")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  if (error) throw new Error(`Failed to check tenant role for certificate: ${error.message}`);

  const role = (data?.role as string | null)?.toLowerCase() as TenantRole | null;
  return role === "owner" || role === "manager" || role === "staff" ? role : null;
}
