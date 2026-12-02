"use client";

import { Download, FileDown, Link2, Loader2, Share2 } from "lucide-react";
import { useSyncExternalStore } from "react";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import {
  type DownloadableCertificate,
  useCertificateActions,
} from "../hooks/useCertificateActions";

const noSubscribe = () => () => {};
/** Native share sheet exists (phones, some desktops). False on the server, so no mismatch. */
const useCanShare = () =>
  useSyncExternalStore(
    noSubscribe,
    () => typeof navigator.share === "function",
    () => false,
  );

interface CertificateActionsProps {
  certificate: DownloadableCertificate;
  pageUrl: string;
}

export function CertificateActions({ certificate, pageUrl }: CertificateActionsProps) {
  const { t } = useLanguage();
  const actions = useCertificateActions(certificate, pageUrl);
  const canShare = useCanShare();
  const spinner = (
    <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
  );

  return (
    <div className="space-y-3">
      {certificate.imageUrl && (
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={actions.downloadPdf}
            disabled={actions.busy !== null}
            aria-busy={actions.busy === "pdf"}
            className={buttonStyles({ className: "w-full" })}
          >
            {actions.busy === "pdf" ? spinner : <FileDown aria-hidden="true" />}
            {t("checkPage.downloadPdf")}
          </button>
          <button
            type="button"
            onClick={actions.downloadPng}
            disabled={actions.busy !== null}
            aria-busy={actions.busy === "png"}
            className={buttonStyles({ variant: "secondary", className: "w-full" })}
          >
            {actions.busy === "png" ? spinner : <Download aria-hidden="true" />}
            {t("checkPage.downloadPng")}
          </button>
        </div>
      )}
      <div className="flex flex-wrap gap-1">
        <button
          type="button"
          onClick={actions.copyLink}
          className={buttonStyles({ variant: "ghost", size: "sm" })}
        >
          <Link2 aria-hidden="true" />
          {t("checkPage.copyLink")}
        </button>
        {canShare && (
          <button
            type="button"
            onClick={actions.share}
            className={buttonStyles({ variant: "ghost", size: "sm" })}
          >
            <Share2 aria-hidden="true" />
            {t("checkPage.share")}
          </button>
        )}
      </div>
    </div>
  );
}
