"use client";

import { AppDialog, dialogBody } from "@/components/app/AppDialog";
import { useLanguage } from "@/contexts/language";
import type { RecipientView } from "./types";

interface RecipientDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recipient: RecipientView;
}

/** Everything stored about one recipient, read-only. */
export function RecipientDetailDialog({
  open,
  onOpenChange,
  recipient,
}: RecipientDetailDialogProps) {
  const { t, language } = useLanguage();
  const birth = recipient.dateOfBirth
    ? new Intl.DateTimeFormat(language === "id" ? "id-ID" : "en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(recipient.dateOfBirth))
    : null;
  const rows: [string, string | null][] = [
    [t("app.recipients.field.email"), recipient.email],
    [t("app.recipients.field.phone"), recipient.phone],
    [t("app.recipients.field.organization"), recipient.organization],
    [t("app.recipients.field.job"), recipient.job],
    [t("app.recipients.field.birth"), birth],
    [t("app.recipients.field.city"), recipient.city],
    [t("app.recipients.field.address"), recipient.address],
    [t("app.recipients.field.notes"), recipient.notes],
  ];

  return (
    <AppDialog open={open} onOpenChange={onOpenChange} title={recipient.name}>
      <dl className={`${dialogBody} divide-y divide-line`}>
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="grid grid-cols-1 gap-1 py-2.5 first:pt-0 last:pb-0 sm:grid-cols-[10rem_1fr] sm:gap-4"
          >
            <dt className="text-sm text-ink-soft">{label}</dt>
            <dd className="whitespace-pre-line break-words text-sm font-medium text-ink">
              {value || <span className="text-ink-soft">–</span>}
            </dd>
          </div>
        ))}
      </dl>
    </AppDialog>
  );
}
