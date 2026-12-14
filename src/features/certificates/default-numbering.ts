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

export function defaultCertificateScope(prefix: string): string {
  return `default:${prefix}`;
}

export function defaultCheckScope(templateId?: string): string {
  return templateId ? `check:${templateId}` : "check:global";
}

/** Format `YYMMDD` + zero-padded sequence (minimum 3 digits, expands cleanly past 999). */
export function formatDefaultCertificateNo(prefix: string, seq: number): string {
  const safeSeq = Math.max(1, Math.floor(seq));
  return `${prefix}${String(safeSeq).padStart(3, "0")}`;
}

/** Parse trailing numeric suffix from a legacy `YYMMDDnnn` certificate number. */
export function parseLegacySequence(certificateNo: string, prefix: string): number {
  if (!certificateNo.startsWith(prefix)) return 0;
  const suffix = certificateNo.slice(prefix.length);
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
