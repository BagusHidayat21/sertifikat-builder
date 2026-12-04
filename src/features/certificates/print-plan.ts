/**
 * Which pages a print-version PDF holds, in order: one page per certificate (its front, for one
 * sheet of pre-printed paper each), or front then score page for printing both sides. Pure.
 */

export type PrintSides = "front" | "both";

export interface PrintSource {
  certificateId: string;
  /** The template has a score page with something on it. */
  hasBack: boolean;
}

export interface PrintPage {
  certificateId: string;
  side: "certificate" | "score";
}

export function printPages(items: readonly PrintSource[], sides: PrintSides): PrintPage[] {
  return items.flatMap(({ certificateId, hasBack }) => [
    { certificateId, side: "certificate" as const },
    ...(sides === "both" && hasBack ? [{ certificateId, side: "score" as const }] : []),
  ]);
}

/** File name for a print PDF: "cetak-" plus the certificate number or batch label, made safe. */
export function printFileName(label: string): string {
  const safe = label
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `cetak-${safe || "sertifikat"}.pdf`;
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
