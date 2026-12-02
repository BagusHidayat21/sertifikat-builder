import type { DownloadableCertificate } from "../hooks/useCertificateDownloads";
import { CertificateDownloads } from "./CertificateDownloads";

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
}

/** The registered data of the certificate, then the download buttons. */
export function CertificateRecord({ heading, rows, download }: CertificateRecordProps) {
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
          <div key={row.label} className="grid gap-0.5 py-3 sm:grid-cols-[8.5rem_1fr] sm:gap-4">
            <dt className="text-sm text-ink-soft">{row.label}</dt>
            <dd className="break-words text-[0.9375rem] font-medium text-ink">
              {row.number ? <NumberWithBreaks value={row.value} /> : row.value}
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

/** Lets a long number like SERKOM/UBIG/JWP/024/2026 wrap after a slash, never inside a part. */
function NumberWithBreaks({ value }: { value: string }) {
  const parts = value.split("/");
  return (
    <span className="tabular-nums">
      {parts.map((part, index) => (
        <span key={index}>
          {index > 0 && (
            <>
              /<wbr />
            </>
          )}
          {part}
        </span>
      ))}
    </span>
  );
}
