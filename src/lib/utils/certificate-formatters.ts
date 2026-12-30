/**
 * Utility functions for certificate formatting
 * Extracted from src/app/templates/generate/page.tsx
 * Date: October 29, 2025
 */
import { excelSerialToIso, toIsoDate } from "./parse-date";
import { getScorePredicate } from "./score-predicates";

const PREDIKAT_TITLE_CASE: Record<string, string> = {
  "SANGAT BAIK": "Sangat Baik",
  BAIK: "Baik",
  "KURANG BAIK": "Kurang Baik",
};

/**
 * Get predikat (grade label) based on numerical score
 * @param nilai - Score value (0-100)
 * @returns Predikat label (Sangat Baik, Baik, Kurang Baik, Tidak Valid)
 *
 * @example
 * getPredikat(95) // "Sangat Baik"
 * getPredikat(80) // "Baik"
 * getPredikat(50) // "Kurang Baik"
 */
export function getPredikat(nilai: number): string {
  const predicate = getScorePredicate(nilai);
  return PREDIKAT_TITLE_CASE[predicate] ?? "Tidak Valid";
}

/**
 * Format nilai prestasi with predikat label
 * @param nilai - Score as string (e.g., "80.5" or "80")
 * @returns Formatted string like "80.5 (Baik)" or empty string if invalid
 *
 * @example
 * formatNilaiPrestasi("85") // "85 (Baik)"
 * formatNilaiPrestasi("95.5") // "95.5 (Sangat Baik)"
 * formatNilaiPrestasi("") // ""
 */
export function formatNilaiPrestasi(nilai: string): string {
  if (!nilai || nilai.trim() === "") return "";

  // Extract numeric value from input (e.g., "80.5" or "80")
  const numericValue = parseFloat(nilai);
  if (isNaN(numericValue)) return nilai;

  const predikat = getPredikat(numericValue);
  return `${numericValue} (${predikat})`;
}

/**
 * Format ISO date string to various display formats
 * @param iso - ISO date string (yyyy-mm-dd)
 * @param fmt - Format code (e.g., 'dd-mm-yyyy', 'dd-indonesian-yyyy')
 * @returns Formatted date string
 *
 * @example
 * formatDateString('2024-01-15', 'dd-mm-yyyy') // "15-01-2024"
 * formatDateString('2024-01-15', 'dd-indonesian-yyyy') // "15 Januari 2024"
 * formatDateString('', 'dd-mm-yyyy') // ""
 */
export function formatDateString(iso: string, fmt: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;

  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const mmm = d.toLocaleString("en-US", { month: "short" });
  const mmmm = d.toLocaleString("en-US", { month: "long" });

  // Indonesian month names
  const indonesianMonths = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
  ];
  const indonesianMonth = indonesianMonths[d.getMonth()];

  switch (fmt) {
    case "dd-mm-yyyy":
      return `${dd}-${mm}-${yyyy}`;
    case "mm-dd-yyyy":
      return `${mm}-${dd}-${yyyy}`;
    case "yyyy-mm-dd":
      return `${yyyy}-${mm}-${dd}`;
    case "dd-mmm-yyyy":
      return `${dd} ${mmm} ${yyyy}`;
    case "dd-mmmm-yyyy":
      return `${dd} ${mmmm} ${yyyy}`;
    case "mmm-dd-yyyy":
      return `${mmm} ${dd}, ${yyyy}`;
    case "mmmm-dd-yyyy":
      return `${mmmm} ${dd}, ${yyyy}`;
    case "dd/mm/yyyy":
      return `${dd}/${mm}/${yyyy}`;
    case "mm/dd/yyyy":
      return `${mm}/${dd}/${yyyy}`;
    case "yyyy/mm/dd":
      return `${yyyy}/${mm}/${dd}`;
    case "dd-indonesian-yyyy":
      return `${dd} ${indonesianMonth} ${yyyy}`;
    default:
      return iso;
  }
}

/**
 * Format date to readable format based on language
 * @param date - Date string or Date object
 * @param language - Language code ('en' | 'id')
 * @returns Formatted date string like "1 Okt 2025" (id) or "1 Oct 2025" (en)
 *
 * @example
 * formatReadableDate('2025-10-01', 'id') // "1 Okt 2025"
 * formatReadableDate('2025-11-02', 'en') // "2 Nov 2025"
 * formatReadableDate(new Date(), 'id') // "1 Okt 2025"
 */
export function formatReadableDate(
  date: string | Date | null | undefined,
  language: "en" | "id" = "id",
): string {
  if (!date) return "";

  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return "";

  const day = d.getDate(); // No leading zero
  const year = d.getFullYear();

  if (language === "id") {
    // Indonesian month abbreviations (as requested: Okt, Nov, Des)
    const indonesianMonths = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "Mei",
      "Jun",
      "Jul",
      "Agu",
      "Sep",
      "Okt",
      "Nov",
      "Des",
    ];
    const month = indonesianMonths[d.getMonth()];
    return `${day} ${month} ${year}`;
  } else {
    // English month abbreviations
    const englishMonths = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    const month = englishMonths[d.getMonth()];
    return `${day} ${month} ${year}`;
  }
}

/**
 * Convert Excel date serial number or string to ISO date
 * Excel stores dates as serial numbers (days since 1900-01-01)
 *
 * @param val - Excel date value (number or string)
 * @returns ISO date string (yyyy-mm-dd) or empty string
 *
 * @example
 * excelDateToISO(44927) // "2023-01-01"
 * excelDateToISO("2024-01-15") // "2024-01-15"
 * excelDateToISO(null) // ""
 */
export function excelDateToISO(val: unknown): string {
  if (val == null || (typeof val === "string" && val === "")) return "";

  if (typeof val === "number") {
    return excelSerialToIso(val) ?? String(val);
  }

  if (typeof val === "string") {
    const iso = toIsoDate(val);
    if (iso) return iso;
    const parsed = Date.parse(val);
    if (!isNaN(parsed)) {
      return new Date(parsed).toISOString().split("T")[0];
    }
  }

  return String(val);
}
