"use client";

import { toast } from "sonner";
import type { TranslationKey } from "@/contexts/language/config";
import { formatIsoDateInTimeZone } from "@/lib/i18n/format";
import { getBrowserTimeZone } from "@/lib/i18n/timezone";
import { fetchCertificatesForBulkAction } from "./actions/bulk";
import { downloadCertificatesZip } from "./download-zip";
import { buildCertificateExportRows, certificateExportFileName } from "./export-rows";

type Translator = (key: TranslationKey, vars?: Record<string, string | number>) => string;

/** Fetches selected certificates, builds an Excel recap workbook, and triggers browser download. */
export async function exportCertificatesExcel(
  organizationSlug: string,
  certificateIds: readonly string[],
  label: string,
  t: Translator,
): Promise<void> {
  if (certificateIds.length === 0) return;
  try {
    const res = await fetchCertificatesForBulkAction(organizationSlug, [...certificateIds]);
    if (!res.ok || res.rows.length === 0) {
      toast.error(t("app.certs.export.failed"));
      return;
    }
    const XLSX = await import("xlsx");
    const todayIso = formatIsoDateInTimeZone(new Date(), getBrowserTimeZone());
    const data = buildCertificateExportRows(res.rows, res.origin, todayIso, {
      certificateNo: t("app.certs.export.col.number"),
      name: t("app.certs.export.col.name"),
      email: t("app.certs.export.col.email"),
      template: t("app.certs.export.col.template"),
      batch: t("app.certs.export.col.batch"),
      issueDate: t("app.certs.export.col.issueDate"),
      expiredDate: t("app.certs.export.col.expiredDate"),
      status: t("app.certs.export.col.status"),
      verifyUrl: t("app.certs.export.col.verifyUrl"),
      valid: t("app.recent.valid"),
      expired: t("app.recent.expired"),
      noExpiry: t("app.certs.noExpiry"),
    });
    const sheet = XLSX.utils.json_to_sheet(data);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "Sertifikat");
    XLSX.writeFile(book, certificateExportFileName(label));
    toast.success(t("app.certs.export.done", { count: data.length }));
  } catch {
    toast.error(t("app.certs.export.failed"));
  }
}

/** Downloads individual certificate PDFs/PNGs into a ZIP and surfaces unified status toasts. */
export async function runCertificatesZipDownload(
  certificateIds: readonly string[],
  label: string,
  t: Translator,
  onProgress: (done: number, total: number) => void,
): Promise<void> {
  if (certificateIds.length === 0) return;
  try {
    const res = await downloadCertificatesZip(certificateIds, label, { onProgress });
    if (res.downloaded === 0) {
      toast.error(t("app.certs.zip.failed"));
    } else if (res.failed > 0) {
      toast.warning(t("app.certs.zip.partial", { downloaded: res.downloaded, failed: res.failed }));
    } else {
      toast.success(t("app.certs.zip.done", { count: res.downloaded }));
    }
  } catch {
    toast.error(t("app.certs.zip.failed"));
  }
}
