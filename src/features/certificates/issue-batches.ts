/**
 * Groups certificates into "issues": rows sharing a `batchName` are grouped together under that
 * name (even across separate runs, e.g. adding missing recipients later), while unnamed rows fall
 * back to same template, same issue date, and created within a short gap. Pure: no DOM, no I/O.
 */

/** Sentinel query value for filtering certificates that have no batch/group name yet. */
export const UNGROUPED_BATCH = "__none__";

export interface BatchableRow {
  templateId: string | null;
  batchName?: string | null;
  issueDate: string;
  createdAt: string;
}

export interface IssueBatch<T extends BatchableRow> {
  /** Stable key: normalized batch name (when named) or template + newest creation time. */
  key: string;
  templateId: string | null;
  /** Group/event name given to this batch, or null when unnamed. */
  batchName: string | null;
  issueDate: string;
  /** Creation time of the newest certificate of the run. */
  issuedAt: string;
  /** Newest first, as the rows came in. */
  items: T[];
}

export interface CertificateBatchGroup<T> {
  /** Display name of the batch, or null for ungrouped certificates. */
  batchName: string | null;
  items: T[];
}

/** Longest pause between two unnamed certificates of one run (the generator saves one at a time). */
export const BATCH_GAP_MS = 15 * 60 * 1000;

function normalizedBatchKey(name: string | null | undefined): string | null {
  const trimmed = name?.trim();
  return trimmed ? trimmed.toLocaleLowerCase("id-ID") : null;
}

/**
 * Groups rows ordered newest first into batches, newest batch first.
 * Named batches merge every row with the same `batchName` (case-insensitive) regardless of time gap.
 * Unnamed rows group by same template, same issue date, and consecutive gap <= `gapMs`.
 */
export function groupIssueBatches<T extends BatchableRow>(
  rows: readonly T[],
  gapMs = BATCH_GAP_MS,
): IssueBatch<T>[] {
  const batches: IssueBatch<T>[] = [];
  const namedByKey = new Map<string, IssueBatch<T>>();
  let currentUnnamed: IssueBatch<T> | null = null;
  let previousUnnamedTime = 0;

  for (const row of rows) {
    const batchKey = normalizedBatchKey(row.batchName);
    if (batchKey) {
      const existing = namedByKey.get(batchKey);
      if (existing) {
        existing.items.push(row);
      } else {
        const label = row.batchName!.trim();
        const batch: IssueBatch<T> = {
          key: `batch:${batchKey}`,
          templateId: row.templateId,
          batchName: label,
          issueDate: row.issueDate,
          issuedAt: row.createdAt,
          items: [row],
        };
        namedByKey.set(batchKey, batch);
        batches.push(batch);
      }
      // A named row interrupts an unnamed streak only if it's unrelated; keep unnamed tracking safe.
      continue;
    }

    const time = Date.parse(row.createdAt);
    const sameRun =
      currentUnnamed !== null &&
      currentUnnamed.templateId === row.templateId &&
      currentUnnamed.issueDate === row.issueDate &&
      Math.abs(previousUnnamedTime - time) <= gapMs;

    if (sameRun && currentUnnamed) {
      currentUnnamed.items.push(row);
    } else {
      currentUnnamed = {
        key: `${row.templateId ?? "none"}-${row.createdAt}`,
        templateId: row.templateId,
        batchName: null,
        issueDate: row.issueDate,
        issuedAt: row.createdAt,
        items: [row],
      };
      batches.push(currentUnnamed);
    }
    previousUnnamedTime = time;
  }

  return batches;
}

/**
 * Groups a page of certificates by `batchName` (case-insensitive), preserving the order of first
 * appearance. Certificates without a `batchName` are collected under a single `batchName: null`
 * group placed at the end (or first if every row is unnamed).
 */
export function groupCertificatesByBatch<T extends { batchName?: string | null }>(
  rows: readonly T[],
): CertificateBatchGroup<T>[] {
  const named: CertificateBatchGroup<T>[] = [];
  const byKey = new Map<string, CertificateBatchGroup<T>>();
  const ungrouped: T[] = [];

  for (const row of rows) {
    const key = normalizedBatchKey(row.batchName);
    if (!key) {
      ungrouped.push(row);
      continue;
    }
    const existing = byKey.get(key);
    if (existing) {
      existing.items.push(row);
    } else {
      const group: CertificateBatchGroup<T> = { batchName: row.batchName!.trim(), items: [row] };
      byKey.set(key, group);
      named.push(group);
    }
  }

  if (ungrouped.length > 0) named.push({ batchName: null, items: ungrouped });
  return named;
}
