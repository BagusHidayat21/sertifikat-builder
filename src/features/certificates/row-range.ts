/**
 * Which rows of an Excel file or pasted sheet are issued:
 * - "all": every data row (1..N)
 * - "range": a contiguous run "from … to …" (inclusive, 1-based)
 * - "pick": specific comma-separated numbers and/or ranges (e.g. "7, 10" or "1-3, 7, 10")
 * Pure: no DOM, no I/O — shared between client UI and server-side validation.
 */

import { toIsoDate } from "@/lib/utils/excel-import";

export type RowSelectionMode = "all" | "range" | "pick";

/** What the person typed: text fields stay strings so partial input is preserved while typing. */
export interface RowRange {
  mode: RowSelectionMode;
  from: string;
  to: string;
  pick: string;
}

export const ALL_ROWS: RowRange = { mode: "all", from: "", to: "", pick: "" };

/** A valid contiguous run of data rows, 1-based and inclusive. */
export interface RowSpan {
  start: number;
  end: number;
}

export type RowSelectionError =
  | { code: "empty" }
  | { code: "invalidRange" }
  | { code: "invalidToken"; token: string }
  | { code: "reversedRange"; token: string }
  | { code: "outOfBounds"; value: number; total: number };

export type ResolvedRowSelection =
  { ok: true; indices: number[]; hadDuplicates: boolean } | { ok: false; error: RowSelectionError };

/** The rows a contiguous range picks out of `total`, or null when empty / out of bounds. */
export function rowSpan(
  range: Pick<RowRange, "mode" | "from" | "to">,
  total: number,
): RowSpan | null {
  if (total < 1) return null;
  if (range.mode === "all") return { start: 1, end: total };
  if (range.mode !== "range") return null;
  const start = Number(range.from.trim());
  const end = Number(range.to.trim());
  if (!Number.isInteger(start) || !Number.isInteger(end)) return null;
  if (start < 1 || end < start || end > total) return null;
  return { start, end };
}

/**
 * Parses a comma-separated list of 1-based data row numbers and inclusive ranges
 * (e.g. `"7, 10"` or `"1-3, 7, 10"`). Deduplicates and sorts ascending.
 */
export function parseRowSelection(input: string, total: number): ResolvedRowSelection {
  if (total < 1) return { ok: false, error: { code: "empty" } };
  const trimmed = input.trim();
  if (!trimmed) return { ok: false, error: { code: "empty" } };

  const tokens = trimmed.split(",");
  const seen = new Set<number>();
  let hadDuplicates = false;

  for (const rawToken of tokens) {
    const token = rawToken.trim();
    if (!token) {
      return { ok: false, error: { code: "invalidToken", token: rawToken || "," } };
    }

    const singleMatch = /^\d+$/.exec(token);
    if (singleMatch) {
      const value = Number(token);
      if (!Number.isSafeInteger(value) || value < 1 || value > total) {
        return { ok: false, error: { code: "outOfBounds", value, total } };
      }
      if (seen.has(value)) hadDuplicates = true;
      seen.add(value);
      continue;
    }

    const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(token);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (!Number.isSafeInteger(start) || start < 1 || start > total) {
        return { ok: false, error: { code: "outOfBounds", value: start, total } };
      }
      if (!Number.isSafeInteger(end) || end < 1 || end > total) {
        return { ok: false, error: { code: "outOfBounds", value: end, total } };
      }
      if (end < start) {
        return { ok: false, error: { code: "reversedRange", token } };
      }
      for (let n = start; n <= end; n++) {
        if (seen.has(n)) hadDuplicates = true;
        seen.add(n);
      }
      continue;
    }

    return { ok: false, error: { code: "invalidToken", token } };
  }

  const indices = [...seen].sort((a, b) => a - b);
  if (indices.length === 0) return { ok: false, error: { code: "empty" } };
  return { ok: true, indices, hadDuplicates };
}

/**
 * Formats 1-based row numbers into a compact human-readable string (e.g. `[1, 2, 3, 7, 10]` →
 * `"1-3, 7, 10"`, `[7, 10]` → `"7, 10"`). Deduplicates and sorts ascending.
 */
export function formatRowSelection(indices: number[]): string {
  const sorted = [...new Set(indices.filter((n) => Number.isInteger(n) && n >= 1))].sort(
    (a, b) => a - b,
  );
  if (sorted.length === 0) return "";

  const parts: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];

  const flush = () => {
    const length = prev - start + 1;
    if (length >= 3) {
      parts.push(`${start}-${prev}`);
    } else if (length === 2) {
      parts.push(String(start), String(prev));
    } else {
      parts.push(String(start));
    }
  };

  for (let i = 1; i < sorted.length; i++) {
    const curr = sorted[i];
    if (curr === prev + 1) {
      prev = curr;
    } else {
      flush();
      start = curr;
      prev = curr;
    }
  }
  flush();
  return parts.join(", ");
}

/** Resolves any `RowRange` mode (`all`, `range`, `pick`) into sorted 1-based row numbers. */
export function resolveRowSelection(range: RowRange, total: number): ResolvedRowSelection {
  if (total < 1) return { ok: false, error: { code: "empty" } };
  if (range.mode === "all") {
    return {
      ok: true,
      indices: Array.from({ length: total }, (_, i) => i + 1),
      hadDuplicates: false,
    };
  }
  if (range.mode === "range") {
    const span = rowSpan(range, total);
    if (!span) return { ok: false, error: { code: "invalidRange" } };
    return {
      ok: true,
      indices: Array.from({ length: span.end - span.start + 1 }, (_, i) => span.start + i),
      hadDuplicates: false,
    };
  }
  return parseRowSelection(range.pick, total);
}

/** The rows of a contiguous span, in their order. */
export function rowsIn<T>(rows: T[], span: RowSpan | null): T[] {
  return span ? rows.slice(span.start - 1, span.end) : [];
}

/** The rows at exact 1-based row numbers, preserving the given order. */
export function rowsAt<T>(rows: T[], rowNumbers: number[] | null): T[] {
  if (!rowNumbers || rowNumbers.length === 0) return [];
  const out: T[] = [];
  for (const n of rowNumbers) {
    const item = rows[n - 1];
    if (item !== undefined) out.push(item);
  }
  return out;
}

export interface RowCheckTarget {
  id: string;
  label: string;
  required: boolean;
  date?: boolean;
}

export interface RowProblem {
  /** 1-based row number as the spreadsheet (or the pasted text) shows it; a header is row 1. */
  row: number;
  message: "nameEmpty" | "valueEmpty" | "dateInvalid";
  field?: string;
}

/** Problems that would stop rows from becoming certificates, found before anything is issued. */
export function checkRows(
  rows: Record<string, string>[],
  mapping: Record<string, string>,
  targets: RowCheckTarget[],
  /** Row number of the first data row: 2 below a header, 1 for pasted rows without one. */
  firstRow = 2,
  /** Optional 1-based data indices of `rows` when non-contiguous rows are selected. */
  rowNumbers?: number[],
): RowProblem[] {
  const problems: RowProblem[] = [];
  rows.forEach((source, index) => {
    const dataIndex = rowNumbers?.[index];
    const row = dataIndex !== undefined ? firstRow + dataIndex - 1 : index + firstRow;
    const value = (id: string) => (mapping[id] ? String(source[mapping[id]] ?? "").trim() : "");
    if (!value("name")) {
      problems.push({ row, message: "nameEmpty" });
      return;
    }
    for (const target of targets) {
      if (target.required && target.id !== "name" && !value(target.id)) {
        problems.push({ row, message: "valueEmpty", field: target.label });
      }
    }
    for (const id of ["issue_date", ...targets.filter((t) => t.date).map((t) => t.id)]) {
      const date = value(id);
      if (date && !toIsoDate(date)) problems.push({ row, message: "dateInvalid", field: date });
    }
  });
  return problems;
}
