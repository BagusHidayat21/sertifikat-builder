"use client";

import { FolderArchive, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { panelLinkClass } from "@/components/app/Panel";
import { useLanguage } from "@/contexts/language";
import { downloadCertificatesZip } from "../../download-zip";

interface ZipBatchButtonProps {
  certificateIds: string[];
  label: string;
}

/** Downloads every certificate in a batch as individual PDF/PNG files bundled in a ZIP archive. */
export function ZipBatchButton({ certificateIds, label }: ZipBatchButtonProps) {
  const { t } = useLanguage();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  async function handleDownload() {
    if (progress || certificateIds.length === 0) return;
    setProgress({ done: 0, total: certificateIds.length });
    try {
      const res = await downloadCertificatesZip(certificateIds, label, {
        onProgress: (done, total) => setProgress({ done, total }),
      });
      if (res.downloaded === 0) {
        toast.error(t("app.certs.zip.failed"));
      } else if (res.failed > 0) {
        toast.warning(
          t("app.certs.zip.partial", { downloaded: res.downloaded, failed: res.failed }),
        );
      } else {
        toast.success(t("app.certs.zip.done", { count: res.downloaded }));
      }
    } catch {
      toast.error(t("app.certs.zip.failed"));
    } finally {
      setProgress(null);
    }
  }

  return (
    <button
      type="button"
      disabled={Boolean(progress)}
      onClick={() => void handleDownload()}
      className={panelLinkClass}
    >
      {progress ? (
        <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
      ) : (
        <FolderArchive aria-hidden="true" />
      )}
      {progress
        ? t("app.certs.zip.progress", { done: progress.done, total: progress.total })
        : t("app.batch.zip")}
    </button>
  );
}
