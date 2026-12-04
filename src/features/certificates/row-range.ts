/**
 * Which rows of an Excel file or pasted sheet are issued, like a mail merge's "From … To …":
 * all of them, or a run of data rows counted from 1 (the first person). Pure: no DOM, no I/O.
 */

/** What the person typed: `from` and `to` stay text so a half-typed number is kept as is. */
export interface RowRange {
  all: boolean;
  from: string;
  to: string;
}

export const ALL_ROWS: RowRange = { all: true, from: "", to: "" };

/** A valid run of data rows, 1-based and inclusive. */
export interface RowSpan {
  start: number;
  end: number;
}

/** The rows the range picks out of `total`, or null when it picks none (empty or out of bounds). */
export function rowSpan(range: RowRange, total: number): RowSpan | null {
  if (total < 1) return null;
  if (range.all) return { start: 1, end: total };
  const start = Number(range.from.trim());
  const end = Number(range.to.trim());
  if (!Number.isInteger(start) || !Number.isInteger(end)) return null;
  if (start < 1 || end < start || end > total) return null;
  return { start, end };
}

/** The rows of a span, in their order. */
export function rowsIn<T>(rows: T[], span: RowSpan | null): T[] {
  return span ? rows.slice(span.start - 1, span.end) : [];
}
