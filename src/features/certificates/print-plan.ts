/**
 * Which pages a print-version PDF holds, in order: front only, back (score) only, two separate PDFs
 * (all fronts in one file and all backs in another, for 1-sided printers), or front then score page
 * interleaved in one PDF for duplex printers. Pure.
 */

export type PrintSides = "front" | "back" | "separate" | "both";
export type PrintFileSuffix = "depan" | "belakang";
export type PdfExportMode = "full" | "print";
export type PrintColorMode = "template" | "color" | "monochrome";

export interface PrintSource {
  certificateId: string;
  /** The template has a score page with something on it. */
  hasBack: boolean;
}

export interface PrintPage {
  certificateId: string;
  side: "certificate" | "score";
}

export interface PrintDocumentPlan {
  /** File name suffix when a single side is isolated, else undefined for combined duplex PDFs. */
  suffix?: PrintFileSuffix;
  pages: PrintPage[];
}

export function printPages(
  items: readonly PrintSource[],
  sides: Exclude<PrintSides, "separate">,
): PrintPage[] {
  if (sides === "front") {
    return items.map(({ certificateId }) => ({ certificateId, side: "certificate" as const }));
  }
  if (sides === "back") {
    return items
      .filter(({ hasBack }) => hasBack)
      .map(({ certificateId }) => ({ certificateId, side: "score" as const }));
  }
  return items.flatMap(({ certificateId, hasBack }) => [
    { certificateId, side: "certificate" as const },
    ...(hasBack ? [{ certificateId, side: "score" as const }] : []),
  ]);
}

/** Splits a print job into 1 PDF (front, back, or combined duplex) or 2 separate PDFs (front + back). */
export function printDocuments(
  items: readonly PrintSource[],
  sides: PrintSides,
): PrintDocumentPlan[] {
  if (sides === "separate") {
    const front = printPages(items, "front");
    const back = printPages(items, "back");
    const docs: PrintDocumentPlan[] = [];
    if (front.length > 0) docs.push({ suffix: "depan", pages: front });
    if (back.length > 0) docs.push({ suffix: "belakang", pages: back });
    return docs;
  }
  const pages = printPages(items, sides);
  if (pages.length === 0) return [];
  const suffix: PrintFileSuffix | undefined =
    sides === "front" ? "depan" : sides === "back" ? "belakang" : undefined;
  return [{ suffix, pages }];
}

/** File name for an exported PDF: "cetak-" (print) or "sertifikat-" (full) plus the label, made safe. */
export function printFileName(
  label: string,
  suffix?: PrintFileSuffix,
  mode: PdfExportMode = "print",
): string {
  const safe = label
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  const base = safe || "sertifikat";
  const prefix = mode === "full" ? "sertifikat" : "cetak";
  return suffix ? `${prefix}-${base}-${suffix}.pdf` : `${prefix}-${base}.pdf`;
}

/**
 * Certificates in number order (numbers compared as numbers: 2610300002 before 2610300010), the
 * order the sheets come out of the printer. Ties keep their given order.
 */
export function inNumberOrder<T extends { certificate_no: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) =>
    a.certificate_no.localeCompare(b.certificate_no, undefined, { numeric: true }),
  );
}
