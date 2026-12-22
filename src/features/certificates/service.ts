import { getClientUser, supabaseClient } from "@/lib/supabase/client";
import { generateXID } from "@/lib/utils/generate-xid";
import type { TenantRole } from "@/features/tenants";
import {
  allocateAtomicNumber,
  defaultCertificateScope,
  formatDatePrefix,
  formatDefaultCertificateNo,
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

export async function generateCertificateNumber(date?: Date): Promise<string> {
  const targetDate = date || new Date();
  const prefix = formatDatePrefix(targetDate);
  const scope = defaultCertificateScope(prefix);

  return allocateAtomicNumber(scope, {
    nextSeq: rpcNextSeq,
    exists: async (candidate) => {
      const { data } = await supabaseClient
        .from("certificates")
        .select("id")
        .eq("certificate_no", candidate)
        .limit(1);
      return Boolean(data && data.length > 0);
    },
    legacyMaxSeq: async () => {
      const { data, error } = await supabaseClient
        .from("certificates")
        .select("certificate_no")
        .like("certificate_no", `${prefix}%`)
        .order("certificate_no", { ascending: false })
        .limit(1);
      if (error || !data || data.length === 0) return 0;
      return parseLegacySequence(data[0].certificate_no, prefix);
    },
    format: (seq) => formatDefaultCertificateNo(prefix, seq),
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
