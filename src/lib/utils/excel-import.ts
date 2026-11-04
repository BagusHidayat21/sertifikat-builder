/**
 * Excel import for certificate generation.
 *
 * Every cell comes back as the text the certificate should print, so the generator never sees
 * Excel serial dates or binary floats: dates become ISO yyyy-mm-dd, numbers keep the decimals
 * shown in Excel with an Indonesian decimal comma (26.4 → "26,4").
 */
import * as XLSX from "xlsx";

export type ExcelRow = Record<string, string>;

const MONTHS: Record<string, number> = {
  januari: 1,
  january: 1,
  jan: 1,
  februari: 2,
  february: 2,
  feb: 2,
  pebruari: 2,
  maret: 3,
  march: 3,
  mar: 3,
  april: 4,
  apr: 4,
  mei: 5,
  may: 5,
  juni: 6,
  june: 6,
  jun: 6,
  juli: 7,
  july: 7,
  jul: 7,
  agustus: 8,
  august: 8,
  agu: 8,
  agt: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  oktober: 10,
  october: 10,
  okt: 10,
  oct: 10,
  november: 11,
  nov: 11,
  nopember: 11,
  desember: 12,
  december: 12,
  des: 12,
  dec: 12,
};

function isoFromParts(year: number, month: number, day: number): string | null {
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
    return null;
  }
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Reads a date typed the ways people type them in Indonesia and returns yyyy-mm-dd, or null.
 * Accepts 2026-10-23, 23/10/2026, 23-10-2026, 23.10.2026 and "23 Oktober 2026".
 * Slash dates are read day-first; 10/23/2026 is rejected rather than guessed.
 */
export function toIsoDate(value: string): string | null {
  const s = value.trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return isoFromParts(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) return isoFromParts(+m[3], +m[2], +m[1]);
  m = s.match(/^(\d{1,2})\s+([A-Za-z]+)\.?\s+(\d{4})$/);
  if (m) {
    const month = MONTHS[m[2].toLowerCase()];
    return month ? isoFromParts(+m[3], month, +m[1]) : null;
  }
  return null;
}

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
