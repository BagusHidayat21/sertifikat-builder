import Image from "next/image";
import { Calendar, FileImage, Folder, Mail } from "lucide-react";
import { imageSrc } from "@/features/verification";
import { cn } from "@/lib/utils";
import type { CertificateRow } from "../../server";
import { CertificateActions, QuickCopyLinkButton } from "./CertificateActions";
import { CertificateCardOpenButton } from "./CertificateCardOpenButton";
import { CertificateCheckbox } from "./CertificateSelection";
import { toCertificateView } from "./to-view";

interface CertificateCardGridProps {
  rows: CertificateRow[];
  origin: string;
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

/** Aesthetic thumbnail-first card grid for certificates (Server Component). */
export function CertificateCardGrid({ rows, origin, date, labels }: CertificateCardGridProps) {
  return (
    <ul className="grid grid-cols-1 gap-3.5 p-3.5 sm:grid-cols-2 sm:gap-4 sm:p-5 lg:grid-cols-3 2xl:grid-cols-4">
      {rows.map((row) => {
        const certificate = toCertificateView(row, origin);
        const expired = certificate.expired;
        const thumbnail = imageSrc(row.thumbnailUrl ?? row.imageUrl, row.updatedAt);

        return (
          <li
            key={row.id}
            className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-paper transition-all hover:border-ink/25 hover:shadow-[0_12px_32px_-20px_rgb(14_42_71/0.45)]"
          >
            <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface">
              <CertificateCardOpenButton
                certificate={certificate}
                className="flex size-full items-center justify-center p-3"
              >
                {thumbnail ? (
                  <Image
                    src={thumbnail}
                    alt=""
                    width={0}
                    height={0}
                    sizes="(min-width: 1536px) 22vw, (min-width: 1024px) 30vw, (min-width: 640px) 46vw, 92vw"
                    unoptimized
                    className="h-auto max-h-full w-auto max-w-full rounded-[4px] border border-line bg-paper object-contain shadow-[0_6px_16px_-6px_rgb(14_42_71/0.22)] transition-transform duration-300 motion-safe:group-hover:scale-[1.03]"
                  />
                ) : (
                  <FileImage className="size-7 text-ink-soft" aria-hidden="true" />
                )}
              </CertificateCardOpenButton>

              <div className="pointer-events-none absolute inset-x-2.5 top-2.5 flex items-start justify-between gap-2">
                <div className="pointer-events-auto flex items-center gap-1.5 rounded-lg bg-paper/90 p-1 shadow-sm backdrop-blur-sm">
                  <CertificateCheckbox id={row.id} number={row.certificateNo} />
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold leading-none",
                      expired ? "bg-danger/10 text-danger" : "bg-verified/10 text-verified",
                    )}
                  >
                    {expired ? labels.expired : labels.valid}
                  </span>
                </div>
                {row.emailSentAt && (
                  <span
                    title={labels.emailSentAt(date.format(new Date(row.emailSentAt)))}
                    className="inline-flex size-6 items-center justify-center rounded-full bg-paper/90 text-brand-strong shadow-sm backdrop-blur-sm"
                  >
                    <Mail className="size-3" aria-hidden="true" />
                    <span className="sr-only">{labels.emailSent}</span>
                  </span>
                )}
              </div>

              {row.retentionStatus !== "active" && labels.retention && (
                <span
                  className={cn(
                    "pointer-events-none absolute bottom-2.5 left-2.5 rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold shadow-sm backdrop-blur-sm",
                    row.retentionStatus === "expiring_soon"
                      ? "bg-paper/95 text-brand-strong"
                      : "bg-paper/95 text-danger",
                  )}
                >
                  {labels.retention[row.retentionStatus]}
                </span>
              )}
            </div>

            <div className="flex flex-1 flex-col gap-2 border-t border-line p-3.5">
              <div className="min-w-0">
                <CertificateCardOpenButton
                  certificate={certificate}
                  className="block w-full truncate text-left text-sm font-semibold text-ink transition-colors hover:text-brand-strong"
                >
                  {row.name}
                </CertificateCardOpenButton>
                <p className="mt-0.5 truncate font-mono text-xs text-ink-soft">
                  {row.certificateNo}
                </p>
              </div>

              {(row.templateName || row.batchName) && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {row.templateName && (
                    <span className="max-w-full truncate rounded-md bg-surface px-2 py-0.5 text-[0.6875rem] font-medium text-ink-soft">
                      {row.templateName}
                    </span>
                  )}
                  {row.batchName && (
                    <span className="inline-flex max-w-full items-center gap-1 rounded-md bg-brand/10 px-2 py-0.5 text-[0.6875rem] font-medium text-brand-strong">
                      <Folder className="size-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{row.batchName}</span>
                    </span>
                  )}
                </div>
              )}

              <div className="mt-auto flex items-center justify-between gap-2 border-t border-line/70 pt-2.5">
                <span className="inline-flex min-w-0 items-center gap-1 text-[0.6875rem] text-ink-soft">
                  <Calendar className="size-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{date.format(new Date(row.issueDate))}</span>
                </span>
                <div className="flex shrink-0 items-center gap-0.5">
                  <QuickCopyLinkButton certificate={certificate} />
                  <CertificateActions certificate={certificate} />
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
