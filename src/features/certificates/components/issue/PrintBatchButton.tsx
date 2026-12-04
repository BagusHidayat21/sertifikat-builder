"use client";

import { Printer } from "lucide-react";
import { panelLinkClass } from "@/components/app/Panel";
import { useLanguage } from "@/contexts/language";
import { useCertificatePanel } from "../list/CertificatePanelProvider";

/** Opens the print version dialog for every certificate of one issue run (owners and managers). */
export function PrintBatchButton({
  certificateIds,
  label,
}: {
  certificateIds: string[];
  label: string;
}) {
  const { t } = useLanguage();
  const panel = useCertificatePanel();
  if (!panel.canManage) return null;
  return (
    <button
      type="button"
      onClick={() => panel.openPrint({ certificateIds, label })}
      className={panelLinkClass}
    >
      <Printer aria-hidden="true" />
      {t("app.issue.history.print", { count: certificateIds.length })}
    </button>
  );
}
