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
 * Sharing the proof: a QR code to open the page on a phone (or download as PNG),
 * the link to paste into a CV/application, and a direct "Add to LinkedIn" profile link.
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
      className="rounded-2xl border border-line p-5 sm:p-6"
    >
      <h2 id="certificate-share" className="text-lg font-semibold text-ink">
        {heading}
      </h2>
      <div className="mt-4 flex items-center gap-4">
        <div
          className="theme-light size-24 shrink-0 rounded-lg bg-paper p-2 ring-1 ring-line [&_svg]:size-full"
          // SVG made on the server by the qrcode package: only <path> data, the URL is encoded, never echoed.
          dangerouslySetInnerHTML={{ __html: qrSvg }}
          aria-hidden="true"
        />
        <div className="min-w-0">
          <p className="text-sm leading-relaxed text-ink-soft">{scanHint}</p>
          <QrDownloadButton qrSvg={qrSvg} certificateNo={certificateNo} />
        </div>
      </div>
      <div className="mt-4 space-y-3">
        <ShareLink pageUrl={pageUrl} recipientName={recipientName} />
        <a
          href={linkedInUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonStyles({ variant: "secondary", size: "sm", className: "w-full" })}
        >
          <Award className="size-4" aria-hidden="true" />
          {linkedInLabel}
          <ExternalLink className="ml-auto size-3.5 text-ink-soft" aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
