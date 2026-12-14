import { NumberWithBreaks } from "@/components/site/NumberWithBreaks";
import type { DownloadableCertificate } from "../hooks/useCertificateDownloads";
import { CertificateDownloads } from "./CertificateDownloads";
import { CopyTextButton } from "./CopyTextButton";

export interface RecordRow {
  label: string;
  value: string;
  /** Certificate numbers: tabular digits, may wrap after a slash. */
  number?: boolean;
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

/** The registered data of the certificate, then the download buttons. */
export function CertificateRecord({
  heading,
  rows,
  download,
  copyNumberLabels,
}: CertificateRecordProps) {
  return (
    <section
      aria-labelledby="certificate-record"
      className="rounded-2xl border border-line p-5 sm:p-6"
    >
      <h2 id="certificate-record" className="text-lg font-semibold text-ink">
        {heading}
      </h2>
      <dl className="mt-4 divide-y divide-line border-t border-line">
        {rows.map((row) => (
          <div
            key={row.label}
            className="grid grid-cols-1 gap-0.5 py-3 sm:grid-cols-[8.5rem_1fr] sm:gap-4"
          >
            <dt className="text-sm text-ink-soft">{row.label}</dt>
            <dd className="break-words text-[0.9375rem] font-medium text-ink">
              {row.number ? (
                <span className="inline-flex items-start gap-1.5">
                  <NumberWithBreaks value={row.value} />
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
        <div className="mt-5">
          <CertificateDownloads certificate={download} />
        </div>
      )}
    </section>
  );
}
