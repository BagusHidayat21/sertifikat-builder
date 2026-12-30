import { Award, ExternalLink } from "lucide-react";
import { buttonStyles } from "@/components/site/button-styles";
import { QrDownloadButton } from "./QrDownloadButton";
import { ShareLink } from "./ShareLink";

interface SharePanelProps {
  heading: string;
  scanHint: string;
  qrSvg: string;
  pageUrl: string;
  recipientName: string;
  certificateNo: string;
  linkedInUrl: string;
  linkedInLabel: string;
}

/**
 * Compact flat credential-sharing card:
 * - QR tile + scan guidance + PNG download
 * - Read-only monospace URL copy row
 * - Full-width "Add to LinkedIn" credential link
 */
export function SharePanel({
  heading,
  scanHint,
  qrSvg,
  pageUrl,
  recipientName,
  certificateNo,
  linkedInUrl,
  linkedInLabel,
}: SharePanelProps) {
  return (
    <section
      aria-labelledby="certificate-share"
      className="overflow-hidden rounded-xl border border-line bg-paper"
    >
      <div className="border-b border-line px-5 py-3.5">
        <h2
          id="certificate-share"
          className="text-sm font-semibold tracking-[-0.01em] text-ink"
        >
          {heading}
        </h2>
      </div>

      <div className="space-y-4 p-5">
        <div className="flex items-center gap-4">
          <div
            className="theme-light size-[4.5rem] shrink-0 rounded-lg border border-line bg-paper p-1.5 [&_svg]:size-full"
            // SVG made on the server by the qrcode package: only <path> data, the URL is encoded, never echoed.
            dangerouslySetInnerHTML={{ __html: qrSvg }}
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs leading-relaxed text-ink-soft">{scanHint}</p>
            <div className="mt-2">
              <QrDownloadButton qrSvg={qrSvg} certificateNo={certificateNo} />
            </div>
          </div>
        </div>

        <ShareLink pageUrl={pageUrl} recipientName={recipientName} />

        <a
          href={linkedInUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonStyles({
            variant: "secondary",
            size: "sm",
            className: "h-10 w-full justify-between px-3.5",
          })}
        >
          <span className="inline-flex items-center gap-2">
            <Award className="size-4 text-brand" aria-hidden="true" />
            <span>{linkedInLabel}</span>
          </span>
          <ExternalLink className="size-3.5 text-ink-soft" aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
