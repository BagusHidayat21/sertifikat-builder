import type { RenderDataEntry } from "@/features/certificates/render-data";
import { ImageLoadError } from "@/lib/render/utils/image-loader";
import { formatDateString } from "@/lib/utils/certificate-formatters";
import { toIsoDate } from "@/lib/utils/excel-import";

/** The server refused the upload (session, permission or server config): retrying cannot help. */
export class UploadRejectedError extends Error {
  constructor(readonly status: number) {
    super(`Upload rejected with HTTP ${status}`);
  }
}

export const RENDER_DATA_FLUSH_SIZE = 25;

/** Values the generator fills itself; the rest of an Excel row is template data. */
export const SYSTEM_COLUMNS = new Set([
  "member_id",
  "name",
  "certificate_no",
  "issue_date",
  "expired_date",
  "description",
  "email",
  "organization",
  "phone",
  "job",
  "address",
  "city",
]);

export type GenerateFailure = { label: string; reason: string; rowIndex?: number };

/** How a run went, for callers that show their own progress and result (the new issue page). */
export interface GenerateSummary {
  total: number;
  generated: number;
  failures: GenerateFailure[];
  warnings: string[];
  /** Rows refused before anything was issued (Excel only). */
  problems: string[];
  /** The run stopped before starting (layout missing, quota reached, nothing to issue). */
  error?: string;
}

export interface GenerateRunOptions {
  /** Called after each certificate (issued or failed). */
  onProgress?: (done: number, total: number) => void;
  /** No toasts: the caller reports progress and the result itself. */
  silent?: boolean;
  /** Optional promo code applied to every certificate in this issuance run. */
  promoCode?: string;
  /** Optional pre-flight credit/quota check before rendering or allocating numbers. */
  beforeIssue?: BeforeIssueCheck;
}

export interface BatchGenerateContext {
  skipRoleCheck?: boolean;
  skipCacheInvalidation?: boolean;
  /** Tenant's unique uppercase prefix code (e.g. `UBIG`) for default `{CODE}-{YYMMDD}-{SEQ:03}` numbering. */
  tenantCode?: string | null;
  /** Optional promo code passed to the atomic issuance RPC. */
  promoCode?: string;
  /** Pre-fetched taken numbers for manual Excel/member inputs; updated as certificates are created. */
  existingNumbers?: Set<string>;
  /** Buffers render-data rows to be upserted in batches instead of 1 query per certificate. */
  enqueueRenderData?: (entry: RenderDataEntry) => void;
}

/**
 * Optional pre-flight gate invoked right before certificate numbers are allocated or rendered.
 * Intended for SaaS quota / subscription enforcement without touching the rendering loop.
 */
export type BeforeIssueCheck = (
  requestedCount: number,
) => Promise<{ ok: true } | { ok: false; reason: string }>;

/** Toasts that do nothing, for silent runs. */
export const quietToast = {
  loading: () => "" as string | number,
  dismiss: () => undefined,
  error: () => "" as string | number,
};

/** A rejection that will repeat for every certificate, so the batch stops instead of burning numbers. */
export function isBatchFatal(err: unknown): boolean {
  if (
    err instanceof Error &&
    (err.name === "InsufficientCreditsError" || err.name === "PromoInvalidError")
  ) {
    return true;
  }
  if (err instanceof UploadRejectedError) return [401, 403, 503].includes(err.status);
  // The server cannot serve template images (misconfigured): every row would fail the same way.
  return err instanceof ImageLoadError && err.status === 503;
}

/** One concise line per failure; the full stack adds nothing for expected errors. */
export function logGenerateFailure(label: string, err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`[generate] "${label}" failed: ${message}`);
}

/** Text for one Excel cell on the certificate: ISO dates follow the date format chosen in the wizard. */
export function excelCellText(value: unknown, dateFormat: string): string {
  const text = value === undefined || value === null ? "" : String(value).trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && toIsoDate(text)
    ? formatDateString(text, dateFormat)
    : text;
}
