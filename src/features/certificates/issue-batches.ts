/**
 * Groups certificates into "issues": the ones made together from one template on one run.
 * There is no batch table, so a run is read back from the rows: same template, same issue date,
 * and created within a short gap of each other. Pure: no DOM, no I/O.
 */

export interface BatchableRow {
  templateId: string | null;
  issueDate: string;
  createdAt: string;
}

export interface IssueBatch<T extends BatchableRow> {
  /** Stable key: the template and the newest row's creation time. */
  key: string;
  templateId: string | null;
  issueDate: string;
  /** Creation time of the newest certificate of the run. */
  issuedAt: string;
  /** Newest first, as the rows came in. */
  items: T[];
}

/** Longest pause between two certificates of one run (the generator saves one at a time). */
export const BATCH_GAP_MS = 15 * 60 * 1000;

/** Groups rows ordered newest first into runs, newest run first. */
export function groupIssueBatches<T extends BatchableRow>(
  rows: readonly T[],
  gapMs = BATCH_GAP_MS,
): IssueBatch<T>[] {
  const batches: IssueBatch<T>[] = [];
  let current: IssueBatch<T> | null = null;
  let previousTime = 0;

  for (const row of rows) {
    const time = Date.parse(row.createdAt);
    const sameRun =
      current !== null &&
      current.templateId === row.templateId &&
      current.issueDate === row.issueDate &&
      Math.abs(previousTime - time) <= gapMs;

    if (sameRun && current) {
      current.items.push(row);
    } else {
      current = {
        key: `${row.templateId ?? "none"}-${row.createdAt}`,
        templateId: row.templateId,
        issueDate: row.issueDate,
        issuedAt: row.createdAt,
        items: [row],
      };
      batches.push(current);
    }
    previousTime = time;
  }
  return batches;
}
