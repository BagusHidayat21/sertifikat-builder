import { Folder, Mail } from "lucide-react";
import { imageSrc } from "@/features/verification";
import { cn } from "@/lib/utils";
import type { CertificateRow } from "../../server";
import {
  CertificateActions,
  CertificatePreviewTrigger,
  QuickCopyLinkButton,
} from "./CertificateActions";
import { CertificateCheckbox } from "./CertificateSelection";
import { toCertificateView } from "./to-view";

interface CertificateListRowProps {
  row: CertificateRow;
  origin: string;
  showBatchBadge: boolean;
  date: Intl.DateTimeFormat;
  labels: {
    until: (date: string) => string;
    noExpiry: string;
    valid: string;
    expired: string;
    emailSent: string;
    emailSentAt: (date: string) => string;
    retention?: {
      expiring_soon: string;
      grace_period: string;
      archived: string;
    };
  };
}

/** Single certificate row (Server Component) used by both flat and grouped views. */
export function CertificateListRow({
  row,
  origin,
  showBatchBadge,
  date,
  labels,
}: CertificateListRowProps) {
  const certificate = toCertificateView(row, origin);
  const expired = certificate.expired;
  const thumbnail = imageSrc(row.thumbnailUrl ?? row.imageUrl, row.updatedAt);

  return (
    <li className="flex items-center gap-2.5 px-3 py-2.5 hover:bg-surface/50 sm:gap-3 sm:px-4">
      <CertificateCheckbox id={row.id} number={row.certificateNo} />
      <CertificatePreviewTrigger certificate={certificate} thumbnail={thumbnail}>
        <span className="font-mono text-xs text-ink/80 sm:text-[0.8125rem]">
          {row.certificateNo}
        </span>
        {row.templateName && <span className="truncate">· {row.templateName}</span>}
        {showBatchBadge && row.batchName && (
          <span className="inline-flex items-center gap-1 rounded-md bg-brand/10 px-1.5 py-0.5 text-[0.7rem] font-medium text-brand-strong sm:text-xs">
            <Folder className="size-3" aria-hidden="true" />
            {row.batchName}
          </span>
        )}
      </CertificatePreviewTrigger>
      <div className="hidden shrink-0 text-right text-sm md:block">
        <p className="text-ink">{date.format(new Date(row.issueDate))}</p>
        <p className="text-ink-soft">
          {row.expiredDate ? labels.until(date.format(new Date(row.expiredDate))) : labels.noExpiry}
        </p>
      </div>
      <span
        className={cn(
          "hidden shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold sm:inline",
          expired ? "bg-danger/10 text-danger" : "bg-verified/10 text-verified",
        )}
      >
        {expired ? labels.expired : labels.valid}
      </span>
      {row.retentionStatus !== "active" && labels.retention && (
        <span
          className={cn(
            "hidden shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold md:inline",
            row.retentionStatus === "expiring_soon"
              ? "bg-brand/10 text-brand-strong"
              : "bg-danger/10 text-danger",
          )}
        >
          {labels.retention[row.retentionStatus]}
        </span>
      )}
      {row.emailSentAt && (
        <span
          title={labels.emailSentAt(date.format(new Date(row.emailSentAt)))}
          className="hidden shrink-0 items-center gap-1 rounded-full bg-brand/10 px-2 py-0.5 text-xs font-medium text-brand-strong lg:inline-flex"
        >
          <Mail className="size-3" aria-hidden="true" />
          {labels.emailSent}
        </span>
      )}
      <div className="flex shrink-0 items-center gap-1">
        <QuickCopyLinkButton certificate={certificate} />
        <CertificateActions certificate={certificate} />
      </div>
    </li>
  );
}
