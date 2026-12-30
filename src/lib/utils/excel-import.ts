/**
 * Excel import for certificate generation.
 *
 * Every cell comes back as the text the certificate should print, so the generator never sees
 * Excel serial dates or binary floats: dates become ISO yyyy-mm-dd, numbers keep the decimals
 * shown in Excel with an Indonesian decimal comma (26.4 → "26,4").
 */
import * as XLSX from "xlsx";
import { isoFromParts, toIsoDate } from "./parse-date";

export { toIsoDate };
export type ExcelRow = Record<string, string>;

function numberText(cell: XLSX.CellObject): string {
  const n = cell.v as number;
  // Keep the decimals Excel displays (format "0.00" → 2), else drop float noise like 26.400000000000002.
  const shown = typeof cell.w === "string" ? cell.w.trim().match(/^-?\d+(?:\.(\d+))?$/) : null;
  const decimals = shown ? (shown[1]?.length ?? 0) : undefined;
  return n.toLocaleString("id-ID", {
    useGrouping: false,
    minimumFractionDigits: decimals ?? 0,
    maximumFractionDigits: decimals ?? 10,
  });
}

function cellText(cell: XLSX.CellObject | undefined): string {
  if (!cell || cell.v === undefined || cell.v === null) return "";
  if (cell.t === "n" && typeof cell.z === "string" && XLSX.SSF.is_date(cell.z)) {
    // Read the date serial directly: a JS Date would shift by a day outside the creator's time zone.
    const d = XLSX.SSF.parse_date_code(cell.v as number);
    return (d && isoFromParts(d.y, d.m, d.d)) ?? "";
  }
  if (cell.t === "d") return toIsoDate(String(cell.v).slice(0, 10)) ?? "";
  if (cell.t === "n") return numberText(cell);
  if (cell.t === "b") return cell.v ? "TRUE" : "FALSE";
  if (cell.t === "e") return "";
  return String(cell.v).trim();
}

/** Parses the first sheet: row 1 is the header, fully empty rows are skipped. */
export function parseExcelBuffer(buffer: ArrayBuffer): ExcelRow[] {
  const workbook = XLSX.read(buffer, { type: "array", cellNF: true });
  const sheetName = workbook.SheetNames[0];
  const sheet = sheetName ? workbook.Sheets[sheetName] : undefined;
  if (!sheet || !sheet["!ref"]) return [];

  const range = XLSX.utils.decode_range(sheet["!ref"]);
  const headers: Array<string | null> = [];
  const seen = new Set<string>();
  for (let c = range.s.c; c <= range.e.c; c++) {
    const header = cellText(sheet[XLSX.utils.encode_cell({ r: range.s.r, c })]);
    // Blank or repeated headers would silently overwrite another column, so they are ignored.
    if (!header || seen.has(header)) {
      headers.push(null);
      continue;
    }
    seen.add(header);
    headers.push(header);
  }

  const rows: ExcelRow[] = [];
  for (let r = range.s.r + 1; r <= range.e.r; r++) {
    const row: ExcelRow = {};
    let hasValue = false;
    headers.forEach((header, i) => {
      if (!header) return;
      const text = cellText(sheet[XLSX.utils.encode_cell({ r, c: range.s.c + i })]);
      row[header] = text;
      if (text) hasValue = true;
    });
    if (hasValue) rows.push(row);
  }
  return rows;
}

export async function parseExcelFile(file: File): Promise<ExcelRow[]> {
  return parseExcelBuffer(await file.arrayBuffer());
}
