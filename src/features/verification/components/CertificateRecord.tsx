import { NumberWithBreaks } from "@/components/site/NumberWithBreaks";
import { cn } from "@/lib/utils";
import type { DownloadableCertificate } from "../hooks/useCertificateDownloads";
import { CertificateDownloads } from "./CertificateDownloads";
import { CopyTextButton } from "./CopyTextButton";

export interface RecordRow {
  label: string;
  value: string;
  /** Certificate numbers: tabular mono digits, may wrap after a slash. */
  number?: boolean;
  /** Semantic emphasis for validity status row. */
  tone?: "verified" | "danger";
}

interface CertificateRecordProps {
  heading: string;
  rows: RecordRow[];
  download: DownloadableCertificate | null;
  copyNumberLabels?: {
    label: string;
    copied: string;
    failed: string;
  };
}

/**
 * Clean flat specification card displaying issuer-registered metadata and download actions.
 * Zero gradients, zero heavy shadows — relies on 1px hairlines and crisp typography.
 */
export function CertificateRecord({
  heading,
  rows,
  download,
  copyNumberLabels,
}: CertificateRecordProps) {
  return (
    <section
      aria-labelledby="certificate-record"
      className="overflow-hidden rounded-xl border border-line bg-paper"
    >
      <div className="border-b border-line px-5 py-3.5">
        <h2
          id="certificate-record"
          className="text-sm font-semibold tracking-[-0.01em] text-ink"
        >
          {heading}
        </h2>
      </div>

      <dl className="divide-y divide-line px-5">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
          >
            <dt className="shrink-0 text-xs text-ink-soft sm:text-[0.8125rem]">{row.label}</dt>
            <dd
              className={cn(
                "break-words text-sm font-medium text-ink sm:text-right",
                row.tone === "verified" && "font-semibold text-verified",
                row.tone === "danger" && "font-semibold text-danger",
              )}
            >
              {row.number ? (
                <span className="inline-flex items-center gap-1 sm:justify-end">
                  <span className="font-mono text-xs font-semibold text-ink sm:text-[0.8125rem]">
                    <NumberWithBreaks value={row.value} />
                  </span>
                  {copyNumberLabels && (
                    <CopyTextButton
                      value={row.value}
                      label={copyNumberLabels.label}
                      copiedAnnouncement={copyNumberLabels.copied}
                      failedAnnouncement={copyNumberLabels.failed}
                    />
                  )}
                </span>
              ) : (
                row.value
              )}
            </dd>
          </div>
        ))}
      </dl>

      {download && (
        <div className="border-t border-line bg-surface p-4">
          <CertificateDownloads certificate={download} />
        </div>
      )}
    </section>
  );
}
