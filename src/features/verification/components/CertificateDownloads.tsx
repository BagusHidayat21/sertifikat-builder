"use client";

import { Download, FileDown, Loader2 } from "lucide-react";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import {
  type DownloadableCertificate,
  useCertificateDownloads,
} from "../hooks/useCertificateDownloads";

/** PDF and PNG buttons under the certificate details. */
export function CertificateDownloads({ certificate }: { certificate: DownloadableCertificate }) {
  const { t } = useLanguage();
  const { busy, downloadPdf, downloadPng } = useCertificateDownloads(certificate);
  const spinner = (
    <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
  );

  return (
    <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
      <button
        type="button"
        onClick={downloadPdf}
        disabled={busy !== null}
        aria-busy={busy === "pdf"}
        className={buttonStyles({ className: "w-full" })}
      >
        {busy === "pdf" ? spinner : <FileDown aria-hidden="true" />}
        {t("checkPage.downloadPdf")}
      </button>
      <button
        type="button"
        onClick={downloadPng}
        disabled={busy !== null}
        aria-busy={busy === "png"}
        className={buttonStyles({ variant: "secondary", className: "w-full" })}
      >
        {busy === "png" ? spinner : <Download aria-hidden="true" />}
        {t("checkPage.downloadPng")}
      </button>
    </div>
  );
}
