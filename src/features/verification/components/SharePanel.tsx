import { ShareLink } from "./ShareLink";

interface SharePanelProps {
  heading: string;
  scanHint: string;
  qrSvg: string;
  pageUrl: string;
  recipientName: string;
}

/**
 * Sharing the proof: a QR code to open the page on a phone (or show it to someone across a desk),
 * and the link to paste into a CV, an application form or a message.
 */
export function SharePanel({ heading, scanHint, qrSvg, pageUrl, recipientName }: SharePanelProps) {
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
        <p className="text-sm leading-relaxed text-ink-soft">{scanHint}</p>
      </div>
      <div className="mt-4">
        <ShareLink pageUrl={pageUrl} recipientName={recipientName} />
      </div>
    </section>
  );
}
