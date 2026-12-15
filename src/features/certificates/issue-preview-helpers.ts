/**
 * Pure helpers for pre-issue review: locate the rows with the longest text so wrap/overflow bugs
 * are caught immediately, and summarize categorical distributions (e.g. Web vs Video Game,
 * assessors) before issuing.
 */

import type { IssueFields } from "./issue-plan";

export interface LongestPreviewTarget {
  /** 0-based index into `rows`. */
  index: number;
  /** 1-based record number in the original sheet (when available). */
  recordNumber: number | null;
  fieldId: string;
  label: string;
  length: number;
}

export interface ColumnDistribution {
  fieldId: string;
  label: string;
  items: Array<{ value: string; count: number }>;
}

const SKIP_DISTRIBUTION_IDS = new Set([
  "name",
  "nama",
  "email",
  "certificate_no",
  "registration_no",
  "nisn",
  "issue_date",
  "expired_date",
  "tempat_tanggal_lahir",
]);

function cellText(
  row: Record<string, string>,
  mapping: Record<string, string>,
  id: string,
): string {
  const column = mapping[id];
  if (column && row[column] !== undefined) return String(row[column]).trim();
  if (row[id] !== undefined) return String(row[id]).trim();
  return "";
}

/**
 * Finds up to 3 unique row indices holding the longest text across key front-side text fields
 * (`name`, `description`/`deskripsi`, `jabatan`, plus remaining mapped custom fields).
 */
export function findLongestPreviewTargets(
  rows: readonly Record<string, string>[],
  mapping: Record<string, string>,
  fields: IssueFields,
  selectedIndices?: readonly number[],
): LongestPreviewTarget[] {
  if (rows.length <= 1) return [];

  const candidates: Array<{ id: string; label: string }> = [
    { id: "name", label: "Nama" },
    { id: "description", label: "Deskripsi" },
    ...fields.custom.map((f) => ({ id: f.id, label: f.label })),
  ];

  // Prioritize description/deskripsi & jabatan before generic custom fields, while keeping name.
  const priorityOrder = (id: string) => {
    if (id === "deskripsi" || id === "description") return 0;
    if (id === "jabatan") return 1;
    if (id === "name") return 2;
    return 3;
  };
  const uniqueCandidates = new Map<string, { id: string; label: string }>();
  for (const c of candidates) {
    if (!uniqueCandidates.has(c.id)) uniqueCandidates.set(c.id, c);
  }
  const ordered = [...uniqueCandidates.values()].sort(
    (a, b) => priorityOrder(a.id) - priorityOrder(b.id),
  );

  const picked: LongestPreviewTarget[] = [];
  const usedIndices = new Set<number>();

  for (const candidate of ordered) {
    if (picked.length >= 3) break;
    let bestIdx = -1;
    let bestLen = 0;
    let minLen = Number.POSITIVE_INFINITY;

    for (let i = 0; i < rows.length; i++) {
      const len = cellText(rows[i], mapping, candidate.id).length;
      if (len > bestLen) {
        bestLen = len;
        bestIdx = i;
      }
      if (len < minLen) minLen = len;
    }

    // Skip uniform columns where every row has the exact same length.
    if (bestIdx === -1 || bestLen === 0 || bestLen === minLen || usedIndices.has(bestIdx)) {
      continue;
    }

    usedIndices.add(bestIdx);
    picked.push({
      index: bestIdx,
      recordNumber: selectedIndices ? (selectedIndices[bestIdx] ?? null) : null,
      fieldId: candidate.id,
      label: candidate.label,
      length: bestLen,
    });
  }

  return picked;
}

/**
 * Summarizes categorical mapped columns (2–8 distinct values across >= 4 rows) so schema/assessor
 * imbalances or typos stand out before issuing. Returns up to 4 most informative columns.
 */
export function summarizeColumnDistributions(
  rows: readonly Record<string, string>[],
  mapping: Record<string, string>,
  fields: IssueFields,
): ColumnDistribution[] {
  if (rows.length < 4) return [];

  const candidates = fields.custom
    .filter((f) => !SKIP_DISTRIBUTION_IDS.has(f.id.toLowerCase()) && Boolean(mapping[f.id]))
    .map((f) => ({ id: f.id, label: f.label }));

  const results: Array<ColumnDistribution & { priority: number }> = [];

  for (const candidate of candidates) {
    const counts = new Map<string, number>();
    for (const row of rows) {
      const val = cellText(row, mapping, candidate.id);
      if (!val) continue;
      counts.set(val, (counts.get(val) ?? 0) + 1);
    }
    const distinct = counts.size;
    if (distinct < 2 || distinct > 8) continue;

    const items = [...counts.entries()]
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));

    const priority =
      candidate.id === "jabatan" || candidate.id === "skema"
        ? 0
        : candidate.id.includes("penguji")
          ? 1
          : 2;

    results.push({
      fieldId: candidate.id,
      label: candidate.label,
      items,
      priority,
    });
  }

  return results
    .sort((a, b) => a.priority - b.priority || a.items.length - b.items.length)
    .slice(0, 4)
    .map(({ fieldId, label, items }) => ({ fieldId, label, items }));
}
