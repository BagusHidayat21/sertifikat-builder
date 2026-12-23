"use client";

import { Download, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { formatIsoDateInTimeZone } from "@/lib/i18n/format";
import { getBrowserTimeZone } from "@/lib/i18n/timezone";
import { exportRecipients } from "../../actions/bulk";
import {
  buildRecipientExportRows,
  type ExportableRecipient,
  type RecipientExportLabels,
  recipientExportFileName,
} from "../../recipients-utils";

/** Shared Excel workbook generator for both full-list and selected-recipient exports. */
export async function downloadRecipientsWorkbook(
  rows: ExportableRecipient[],
  slug: string,
  labels: RecipientExportLabels,
  suffix?: string,
): Promise<void> {
  const XLSX = await import("xlsx");
  const todayIso = formatIsoDateInTimeZone(new Date(), getBrowserTimeZone());
  const data = buildRecipientExportRows(rows, labels);
  const sheet = XLSX.utils.json_to_sheet(data);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Penerima");
  XLSX.writeFile(book, recipientExportFileName(slug, suffix, todayIso));
}

export function useRecipientExportLabels(): RecipientExportLabels {
  const { t } = useLanguage();
  return {
    name: t("app.recipients.field.name"),
    email: t("app.recipients.field.email"),
    phone: t("app.recipients.field.phone"),
    organization: t("app.recipients.field.organization"),
    job: t("app.recipients.field.job"),
    birth: t("app.recipients.field.birth"),
    city: t("app.recipients.field.city"),
    address: t("app.recipients.field.address"),
    notes: t("app.recipients.field.notes"),
    certificates: t("app.recipients.col.certificates"),
    added: t("app.recipients.col.added"),
  };
}

/** Page header action that exports all recipients matching the current search to `.xlsx`. */
export function ExportRecipientsButton({
  slug,
  q,
  total,
}: {
  slug: string;
  q: string;
  total: number;
}) {
  const { t } = useLanguage();
  const labels = useRecipientExportLabels();
  const [busy, setBusy] = useState(false);

  if (total === 0) return null;

  async function handleExport() {
    if (busy) return;
    setBusy(true);
    try {
      const res = await exportRecipients(slug, { q });
      if (!res.ok || res.rows.length === 0) {
        toast.error(t("app.recipients.export.failed"));
        return;
      }
      await downloadRecipientsWorkbook(res.rows, slug, labels, q ? "filter" : undefined);
      toast.success(t("app.recipients.export.done", { count: res.rows.length }));
    } catch {
      toast.error(t("app.recipients.export.failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleExport()}
      disabled={busy}
      aria-busy={busy}
      className={buttonStyles({ variant: "secondary", size: "sm" })}
    >
      {busy ? (
        <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
      ) : (
        <Download aria-hidden="true" />
      )}
      {t("app.recipients.export.open")}
    </button>
  );
}
