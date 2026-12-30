"use client";

import type { ReactNode } from "react";
import { useLanguage } from "@/contexts/language";
import { useCertificatePanel } from "./CertificatePanelProvider";
import type { CertificateView } from "./types";

/** Client trigger button inside CertificateCardGrid so cards stay Server Components. */
export function CertificateCardOpenButton({
  certificate,
  className,
  children,
}: {
  certificate: CertificateView;
  className?: string;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  const panel = useCertificatePanel();
  return (
    <button
      type="button"
      onClick={() => panel.open("preview", certificate)}
      aria-label={t("app.certs.previewOf", { name: certificate.name })}
      className={className}
    >
      {children}
    </button>
  );
}
