"use client";

import { FileSpreadsheet, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { panelLinkClass } from "@/components/app/Panel";
import { useLanguage } from "@/contexts/language";
import { fetchCertificatesForBulkAction } from "../../actions";
import { buildCertificateExportRows, certificateExportFileName } from "../../export-rows";

/** Downloads an Excel recap (including verification links) for one batch in IssueHistory. */
export function ExportBatchButton({
  organizationSlug,
  certificateIds,
  label,
}: {
  organizationSlug: string;
  certificateIds: string[];
  label: string;
}) {
  const { t } = useLanguage();
  const [exporting, setExporting] = useState(false);

  async function handleExport() {
    if (exporting || certificateIds.length === 0) return;
    setExporting(true);
    try {
      const res = await fetchCertificatesForBulkAction(organizationSlug, certificateIds);
      if (!res.ok || res.rows.length === 0) {
        toast.error(t("app.certs.export.failed"));
        return;
      }
      const XLSX = await import("xlsx");
      const todayIso = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(
        new Date(),
      );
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
    } finally {
      setExporting(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleExport()}
      disabled={exporting}
      className={panelLinkClass}
    >
      {exporting ? (
        <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
      ) : (
        <FileSpreadsheet aria-hidden="true" />
      )}
      {t("app.certs.export.excel")}
    </button>
  );
}
