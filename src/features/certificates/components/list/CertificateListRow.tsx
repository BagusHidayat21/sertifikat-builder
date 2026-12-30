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

export interface CertificateRowLabels {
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
}

interface CertificateListRowProps {
  row: CertificateRow;
  origin: string;
  showBatchColumn: boolean;
  showSelectColumn: boolean;
  date: Intl.DateTimeFormat;
  labels: CertificateRowLabels;
}

/** Single certificate table row (Server Component) used by both flat and grouped tables. */
export function CertificateListRow({
  row,
  origin,
  showBatchColumn,
  showSelectColumn,
  date,
  labels,
}: CertificateListRowProps) {
  const certificate = toCertificateView(row, origin);
  const expired = certificate.expired;
  const thumbnail = imageSrc(row.thumbnailUrl ?? row.imageUrl, row.updatedAt);

  return (
    <tr className="transition-colors hover:bg-surface/50">
      {showSelectColumn && (
        <td className="w-10 py-2.5 pl-4 pr-2 align-middle">
          <CertificateCheckbox id={row.id} number={row.certificateNo} />
        </td>
      )}
      <td
        className={cn(
          "min-w-[200px] max-w-[260px] py-2.5 pr-3 align-middle lg:max-w-[340px]",
          showSelectColumn ? "pl-2" : "pl-4",
        )}
      >
        <CertificatePreviewTrigger certificate={certificate} thumbnail={thumbnail}>
          {row.templateName && <span className="truncate">{row.templateName}</span>}
        </CertificatePreviewTrigger>
      </td>
      <td
        title={row.certificateNo}
        className="max-w-[200px] truncate whitespace-nowrap px-3 py-2.5 align-middle font-mono text-[0.8125rem] text-ink/85"
      >
        {row.certificateNo}
      </td>
      {showBatchColumn && (
        <td className="whitespace-nowrap px-3 py-2.5 align-middle">
          {row.batchName ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-brand/10 px-2 py-0.5 text-xs font-medium text-brand-strong">
              <Folder className="size-3 shrink-0" aria-hidden="true" />
              <span className="max-w-[160px] truncate">{row.batchName}</span>
            </span>
          ) : (
            <span className="text-ink-soft">–</span>
          )}
        </td>
      )}
      <td className="whitespace-nowrap px-3 py-2.5 align-middle tabular-nums">
        <p className="text-sm text-ink">{date.format(new Date(row.issueDate))}</p>
        <p className="text-xs text-ink-soft">
          {row.expiredDate ? labels.until(date.format(new Date(row.expiredDate))) : labels.noExpiry}
        </p>
      </td>
      <td className="whitespace-nowrap px-3 py-2.5 align-middle">
        <div className="flex flex-wrap items-center gap-1">
          <span
            className={cn(
              "inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold",
              expired ? "bg-danger/10 text-danger" : "bg-verified/10 text-verified",
            )}
          >
            {expired ? labels.expired : labels.valid}
          </span>
          {row.retentionStatus !== "active" && labels.retention && (
            <span
              className={cn(
                "inline-flex rounded-full px-2 py-0.5 text-xs font-semibold",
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
              className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2 py-0.5 text-xs font-medium text-brand-strong"
            >
              <Mail className="size-3" aria-hidden="true" />
              {labels.emailSent}
            </span>
          )}
        </div>
      </td>
      <td className="w-20 whitespace-nowrap py-2.5 pl-2 pr-4 text-right align-middle">
        <div className="inline-flex items-center justify-end gap-0.5">
          <QuickCopyLinkButton certificate={certificate} />
          <CertificateActions certificate={certificate} />
        </div>
      </td>
    </tr>
  );
}
