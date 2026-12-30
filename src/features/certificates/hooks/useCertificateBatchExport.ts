"use client";

import { useState } from "react";
import { useLanguage } from "@/contexts/language";
import { exportCertificatesExcel, runCertificatesZipDownload } from "../export-excel-client";

interface UseCertificateBatchExportOptions {
  organizationSlug: string;
  certificateIds: string[];
  label: string;
}

/** Shared Excel export + ZIP download state and handlers for certificate batch/selection bars. */
export function useCertificateBatchExport({
  organizationSlug,
  certificateIds,
  label,
}: UseCertificateBatchExportOptions) {
  const { t } = useLanguage();
  const [exporting, setExporting] = useState(false);
  const [zipProgress, setZipProgress] = useState<{ done: number; total: number } | null>(null);

  async function handleExportExcel() {
    if (exporting || certificateIds.length === 0) return;
    setExporting(true);
    try {
      await exportCertificatesExcel(organizationSlug, certificateIds, label, t);
    } finally {
      setExporting(false);
    }
  }

  async function handleDownloadZip() {
    if (zipProgress || certificateIds.length === 0) return;
    setZipProgress({ done: 0, total: certificateIds.length });
    try {
      await runCertificatesZipDownload(certificateIds, label, t, (done, tot) =>
        setZipProgress({ done, total: tot }),
      );
    } finally {
      setZipProgress(null);
    }
  }

  return {
    exporting,
    zipProgress,
    handleExportExcel,
    handleDownloadZip,
  };
}
