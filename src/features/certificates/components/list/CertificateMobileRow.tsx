import Image from "next/image";
import { FileImage, Folder, Mail } from "lucide-react";
import { imageSrc } from "@/features/verification";
import { cn } from "@/lib/utils";
import type { CertificateRow } from "../../server";
import { CertificateActions, QuickCopyLinkButton } from "./CertificateActions";
import { CertificateCardOpenButton } from "./CertificateCardOpenButton";
import type { CertificateRowLabels } from "./CertificateListRow";
import { CertificateCheckbox } from "./CertificateSelection";
import { toCertificateView } from "./to-view";

interface CertificateMobileRowProps {
  row: CertificateRow;
  origin: string;
  showBatchBadge: boolean;
  showSelectColumn: boolean;
  date: Intl.DateTimeFormat;
  labels: CertificateRowLabels;
}

/** Compact single-column certificate row for phones (`< md`) so lists never overflow horizontally. */
export function CertificateMobileRow({
  row,
  origin,
  showBatchBadge,
  showSelectColumn,
  date,
  labels,
}: CertificateMobileRowProps) {
  const certificate = toCertificateView(row, origin);
  const expired = certificate.expired;
  const thumbnail = imageSrc(row.thumbnailUrl ?? row.imageUrl, row.updatedAt);

  return (
    <li className="w-full min-w-0 px-3 py-3 transition-colors hover:bg-surface/40">
      <div className="flex w-full min-w-0 items-start gap-2.5">
        {showSelectColumn && (
          <div className="shrink-0 pt-1">
            <CertificateCheckbox id={row.id} number={row.certificateNo} />
          </div>
        )}
        <CertificateCardOpenButton
          certificate={certificate}
          className="group flex min-w-0 flex-1 items-start gap-2.5 text-left"
        >
          <span className="flex h-11 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[4px] bg-surface p-0.5">
            {thumbnail ? (
              <Image
                src={thumbnail}
                alt=""
                width={0}
                height={0}
                sizes="56px"
                unoptimized
                className="h-auto max-h-full w-auto max-w-full rounded-[2px] border border-line bg-paper object-contain shadow-sm"
              />
            ) : (
              <FileImage className="size-4 text-ink-soft" aria-hidden="true" />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-ink group-hover:text-brand-strong">
              {row.name}
            </span>
            <span className="mt-0.5 block truncate font-mono text-xs text-ink/80">
              {row.certificateNo}
            </span>
            {row.templateName && (
              <span className="mt-0.5 block truncate text-xs text-ink-soft">{row.templateName}</span>
            )}
          </span>
        </CertificateCardOpenButton>
        <div className="flex shrink-0 items-center gap-0.5">
          <QuickCopyLinkButton certificate={certificate} />
          <CertificateActions certificate={certificate} />
        </div>
      </div>

      <div
        className={cn(
          "mt-2 flex min-w-0 flex-wrap items-center gap-1.5",
          showSelectColumn && "pl-6",
        )}
      >
        <span
          className={cn(
            "inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold",
            expired ? "bg-danger/10 text-danger" : "bg-verified/10 text-verified",
          )}
        >
          {expired ? labels.expired : labels.valid}
        </span>
        {row.retentionStatus !== "active" && labels.retention && (
          <span
            className={cn(
              "inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold",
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
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand/10 px-2 py-0.5 text-xs font-medium text-brand-strong"
          >
            <Mail className="size-3" aria-hidden="true" />
            {labels.emailSent}
          </span>
        )}
        {showBatchBadge && row.batchName && (
          <span className="inline-flex max-w-full items-center gap-1 rounded-md bg-brand/10 px-2 py-0.5 text-xs font-medium text-brand-strong">
            <Folder className="size-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{row.batchName}</span>
          </span>
        )}
        <span className="ml-auto shrink-0 text-xs tabular-nums text-ink-soft">
          {date.format(new Date(row.issueDate))}
        </span>
      </div>
    </li>
  );
}
