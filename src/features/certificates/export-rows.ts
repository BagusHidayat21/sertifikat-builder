/** Builds the public verification URL (short `/c/{xid}` when available, otherwise `/verify/{no}`). */
export function certificateVerifyUrl(
  origin: string,
  certificateNo: string,
  xid?: string | null,
): string {
  const base = origin.replace(/\/$/, "");
  if (xid?.trim()) return `${base}/c/${encodeURIComponent(xid.trim())}`;
  const encodedNo = certificateNo
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  return `${base}/cek/${encodedNo}`;
}

export interface ExportableCertificate {
  id: string;
  certificateNo: string;
  name: string;
  email: string | null;
  templateName: string | null;
  batchName: string | null;
  category: string | null;
  issueDate: string;
  expiredDate: string | null;
  imageUrl: string | null;
  scoreImageUrl: string | null;
  xid: string | null;
}

export interface CertificateExportLabels {
  certificateNo: string;
  name: string;
  email: string;
  template: string;
  batch: string;
  issueDate: string;
  expiredDate: string;
  status: string;
  verifyUrl: string;
  valid: string;
  expired: string;
  noExpiry: string;
}

/** Formats certificate rows into flat spreadsheet records including public verification URLs. */
export function buildCertificateExportRows(
  rows: readonly ExportableCertificate[],
  origin: string,
  todayIso: string,
  labels: CertificateExportLabels,
): Record<string, string>[] {
  return rows.map((row) => {
    const isExpired = Boolean(row.expiredDate) && row.expiredDate! < todayIso;
    const verifyUrl = certificateVerifyUrl(origin, row.certificateNo, row.xid);
    return {
      [labels.certificateNo]: row.certificateNo,
      [labels.name]: row.name,
      [labels.email]: row.email ?? "",
      [labels.template]: row.templateName ?? "",
      [labels.batch]: row.batchName ?? "",
      [labels.issueDate]: row.issueDate,
      [labels.expiredDate]: row.expiredDate ?? labels.noExpiry,
      [labels.status]: isExpired ? labels.expired : labels.valid,
      [labels.verifyUrl]: verifyUrl,
    };
  });
}

/** Produces a clean `.xlsx` download filename from a batch or selection label. */
export function certificateExportFileName(label: string): string {
  const safe = label
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `rekap-sertifikat-${safe || "pilihan"}.xlsx`;
}

const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Splits certificates into email-ready recipients vs skipped (missing valid email or image). */
export function partitionBulkEmailTargets(rows: readonly ExportableCertificate[]) {
  const sendable: ExportableCertificate[] = [];
  const skippedNoEmail: ExportableCertificate[] = [];
  const skippedNoImage: ExportableCertificate[] = [];

  for (const row of rows) {
    const email = row.email?.trim() ?? "";
    if (!SIMPLE_EMAIL_RE.test(email)) {
      skippedNoEmail.push(row);
    } else if (!row.imageUrl) {
      skippedNoImage.push(row);
    } else {
      sendable.push(row);
    }
  }

  return { sendable, skippedNoEmail, skippedNoImage };
}
