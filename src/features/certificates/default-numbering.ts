/**
 * Pure, testable orchestration for default certificate & check numbering.
 * Routes through the atomic `next_certificate_seq` RPC so concurrent issuing
 * never allocates duplicate numbers, while safely advancing past any legacy rows
 * that predated the counter.
 */

export function formatDatePrefix(date: Date): string {
  const year = date.getFullYear().toString().slice(-2);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}

const SKIPPED_PREFIX_WORDS = new Set([
  "PT",
  "CV",
  "UD",
  "TBK",
  "YAYASAN",
  "INC",
  "LTD",
  "LLC",
  "CORP",
]);

/** Uppercase alphanumeric tenant code (at most 10 chars), stripping invalid symbols. */
export function normalizeTenantCode(raw: string): string {
  return raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 10);
}

/**
 * Mirrors SQL `private.derive_tenant_code(p_name)`: derives a short uppercase ASCII prefix
 * (2-10 chars) from an organization name, ignoring common legal prefixes.
 */
export function deriveTenantCodeFromName(name: string): string {
  const cleaned = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
  if (!cleaned) return "ORG";

  const words = cleaned.split(/\s+/).filter(Boolean);
  const filtered = words.filter((w) => !SKIPPED_PREFIX_WORDS.has(w));
  const target = filtered.length > 0 ? filtered : words;

  let code: string;
  if (target.length >= 3) {
    code = target
      .slice(0, 4)
      .map((w) => w[0])
      .join("");
  } else if (target.length === 2) {
    code = target[0].slice(0, 2) + target[1].slice(0, 2);
  } else {
    code = target[0].slice(0, 4);
  }

  const normalized = normalizeTenantCode(code);
  return normalized.length >= 2 ? normalized : "ORG";
}

export function defaultCertificateScope(prefix: string, tenantId?: string | null): string {
  const id = tenantId?.trim();
  return id ? `default:${id}:${prefix}` : `default:${prefix}`;
}

export function defaultCheckScope(templateId?: string): string {
  return templateId ? `check:${templateId}` : "check:global";
}

/**
 * Format default daily certificate number:
 * - With tenant code: `{CODE}-{YYMMDD}-{SEQ:03}` (e.g. `UBIG-261223-001`)
 * - Legacy fallback without tenant code: `{YYMMDD}{SEQ:03}` (e.g. `261223001`)
 */
export function formatDefaultCertificateNo(
  prefix: string,
  seq: number,
  tenantCode?: string | null,
): string {
  const safeSeq = Math.max(1, Math.floor(seq));
  const padded = String(safeSeq).padStart(3, "0");
  const code = tenantCode ? normalizeTenantCode(tenantCode) : "";
  return code ? `${code}-${prefix}-${padded}` : `${prefix}${padded}`;
}

/** Parse trailing numeric suffix from a legacy `YYMMDDnnn` or `{CODE}-YYMMDD-nnn` number. */
export function parseLegacySequence(
  certificateNo: string,
  prefix: string,
  tenantCode?: string | null,
): number {
  const code = tenantCode ? normalizeTenantCode(tenantCode) : "";
  const fullPrefix = code ? `${code}-${prefix}-` : prefix;
  if (!certificateNo.startsWith(fullPrefix)) return 0;
  const suffix = certificateNo.slice(fullPrefix.length);
  if (!/^\d+$/.test(suffix)) return 0;
  const parsed = Number.parseInt(suffix, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export interface AtomicAllocatorDeps {
  /** Atomically increments and returns the next integer for `scope`. Returns `null` if RPC unavailable. */
  nextSeq: (scope: string) => Promise<number | null>;
  /** Returns true if a certificate already holds `candidate` (legacy pre-counter rows). */
  exists: (candidate: string) => Promise<boolean>;
  /** Fallback scan used only when the atomic RPC is unavailable. */
  legacyMaxSeq: () => Promise<number>;
  /** Format a positive sequence integer into the final string. */
  format: (seq: number) => string;
  /** Maximum catch-up iterations when advancing past legacy rows. */
  maxCatchUp?: number;
}

/**
 * Allocates the next unused number atomically via `nextSeq`.
 * If the database already contains legacy rows for this scope (created before the counter existed),
 * advances the counter until an unused candidate is found so no duplicate is ever returned.
 */
export async function allocateAtomicNumber(
  scope: string,
  deps: AtomicAllocatorDeps,
): Promise<string> {
  const maxAttempts = deps.maxCatchUp ?? 500;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const seq = await deps.nextSeq(scope);
    if (seq === null || !Number.isInteger(seq) || seq < 1) {
      const fallbackSeq = (await deps.legacyMaxSeq()) + 1;
      return deps.format(fallbackSeq);
    }

    const candidate = deps.format(seq);
    const taken = await deps.exists(candidate);
    if (!taken) return candidate;
  }

  throw new Error(
    `Could not allocate unused sequence for scope "${scope}" after ${maxAttempts} attempts`,
  );
}
