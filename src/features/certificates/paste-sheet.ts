/**
 * Rows pasted on the issue page, turned into the same sheet an Excel upload gives, so the column
 * matching, checks and issuing are the Excel ones. Pure: no DOM, no I/O.
 */

import { parsePastedTable } from "@/lib/utils/paste-import";
import { type ExcelTarget, guessMapping, isEmail } from "./issue-plan";

export interface PastedSheet {
  columns: string[];
  rows: Record<string, string>[];
  /** Line of the pasted text the first row came from (2 after a header line), for problems. */
  firstRow: number;
}

/** True when the first pasted row names columns the template asks for ("Nama", "Email", …). */
export function looksLikeHeader(cells: string[], targets: ExcelTarget[]): boolean {
  const titles = cells.filter(Boolean);
  if (titles.length === 0 || new Set(titles).size !== titles.length) return false;
  return Object.keys(guessMapping(titles, targets)).length > 0;
}

/**
 * The pasted cells as a sheet. With a header line its cells name the columns (a blank or repeated
 * title gets the untitled name, so no column is lost); without one, columns are numbered.
 */
export function sheetFromCells(
  cells: string[][],
  hasHeader: boolean,
  untitled: (position: number) => string,
): PastedSheet {
  const [head = [], ...rest] = cells;
  const body = hasHeader ? rest : cells;
  const width = head.length;
  const columns: string[] = [];
  for (let i = 0; i < width; i++) {
    const title = hasHeader ? head[i] : "";
    columns.push(title && !columns.includes(title) ? title : untitled(i + 1));
  }
  const rows = body.map((row) => Object.fromEntries(columns.map((col, i) => [col, row[i] ?? ""])));
  return { columns, rows, firstRow: hasHeader ? 2 : 1 };
}

/**
 * Columns matched to what the template needs. Titled columns are matched by name like Excel.
 * Untitled ones go in order (1st column → 1st value, …), as when rows are copied from the sample,
 * except a column holding only email addresses, which is the email.
 */
export function startingMapping(
  sheet: PastedSheet,
  targets: ExcelTarget[],
  hasHeader: boolean,
): Record<string, string> {
  if (hasHeader) return guessMapping(sheet.columns, targets);
  const emailColumn = targets.some((target) => target.id === "email")
    ? sheet.columns.find((col) => {
        const values = sheet.rows.map((row) => row[col]).filter(Boolean);
        return values.length > 0 && values.every(isEmail);
      })
    : undefined;
  const columns = sheet.columns.filter((col) => col !== emailColumn);
  const inOrder = targets.filter((target) => !(emailColumn && target.id === "email"));
  return {
    ...Object.fromEntries(
      inOrder.slice(0, columns.length).map((target, i) => [target.id, columns[i]]),
    ),
    ...(emailColumn ? { email: emailColumn } : {}),
  };
}

export interface PasteResult {
  sheet: PastedSheet | null;
  /** Whether the first line was read as column titles (detected unless the person chose). */
  hasHeader: boolean;
}

/** Reads pasted text: `header` null detects the title line, true/false is the person's choice. */
export function readPaste(
  text: string,
  header: boolean | null,
  targets: ExcelTarget[],
  untitled: (position: number) => string,
): PasteResult {
  const cells = parsePastedTable(text);
  if (cells.length === 0) return { sheet: null, hasHeader: header ?? false };
  const hasHeader = header ?? (cells.length > 1 && looksLikeHeader(cells[0], targets));
  const sheet = sheetFromCells(cells, hasHeader, untitled);
  return { sheet: sheet.rows.length > 0 ? sheet : null, hasHeader };
}
