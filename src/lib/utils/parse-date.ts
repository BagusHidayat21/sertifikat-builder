/**
 * Pure, dependency-free ISO date parsing helpers (Indonesian & English formats, Excel serials).
 * Safe to import from client components, server actions, and Excel importers without pulling `xlsx`.
 */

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

/** Validates calendar parts and formats `YYYY-MM-DD`, returning `null` for impossible dates. */
export function isoFromParts(year: number, month: number, day: number): string | null {
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
    return null;
  }
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Converts an Excel date serial (days since 1899-12-30) to `YYYY-MM-DD`, or `null` if out of range. */
export function excelSerialToIso(serial: number): string | null {
  if (!Number.isFinite(serial) || serial <= 0 || serial >= 100_000) return null;
  const date = new Date(Date.UTC(1899, 11, 30) + Math.round(serial) * 86_400_000);
  return date.toISOString().slice(0, 10);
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

/**
 * Parses an unknown spreadsheet/form value (Excel serial, `Date`, or date string) into `YYYY-MM-DD`,
 * returning `""` when empty or unparseable.
 */
export function parseFlexibleIsoDate(value: unknown): string {
  if (typeof value === "number") {
    return excelSerialToIso(value) ?? "";
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  const text = String(value ?? "").trim();
  if (!text) return "";
  return toIsoDate(text) ?? "";
}
