export interface LinkedInCertParams {
  /** Certificate title / program name shown on LinkedIn. */
  name: string;
  /** Issuing organization name (optional; omitted if blank). */
  organizationName?: string | null;
  /** Issue date ISO string (`YYYY-MM-DD` or full ISO timestamp). */
  issueDate?: string | null;
  /** Expiration date ISO string (`YYYY-MM-DD` or full ISO timestamp). */
  expiredDate?: string | null;
  /** Credential ID (certificate number). */
  certId?: string | null;
  /** Public verification URL. */
  certUrl: string;
}

/** Extract numeric `{ year, month }` (1-12) from a `YYYY-MM-DD...` date string. */
export function parseIsoYearMonth(
  value: string | null | undefined,
): { year: number; month: number } | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return null;
  }
  return { year, month };
}

/**
 * Builds LinkedIn's standard "Add to profile — Licenses & Certifications" deep link.
 * Docs: https://addtoprofile.linkedin.com/
 */
export function buildLinkedInAddCertUrl(params: LinkedInCertParams): string {
  const url = new URL("https://www.linkedin.com/profile/add");
  url.searchParams.set("startTask", "CERTIFICATION_NAME");

  const name = params.name.trim();
  if (name) url.searchParams.set("name", name);

  const org = params.organizationName?.trim();
  if (org) url.searchParams.set("organizationName", org);

  const issued = parseIsoYearMonth(params.issueDate);
  if (issued) {
    url.searchParams.set("issueYear", String(issued.year));
    url.searchParams.set("issueMonth", String(issued.month));
  }

  const expired = parseIsoYearMonth(params.expiredDate);
  if (expired) {
    url.searchParams.set("expirationYear", String(expired.year));
    url.searchParams.set("expirationMonth", String(expired.month));
  }

  const certId = params.certId?.trim();
  if (certId) url.searchParams.set("certId", certId);

  if (params.certUrl.trim()) {
    url.searchParams.set("certUrl", params.certUrl.trim());
  }

  return url.toString();
}

/** Clean filename for downloaded verification QR PNG. */
export function qrDownloadFileName(certificateNo: string): string {
  const safe =
    certificateNo
      .trim()
      .replace(/[^a-zA-Z0-9-_]+/g, "-")
      .replace(/^-+|-+$/g, "") || "sertifikat";
  return `qr-${safe}.png`;
}
