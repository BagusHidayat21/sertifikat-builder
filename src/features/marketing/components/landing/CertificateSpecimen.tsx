import { GuillocheFrame } from "./GuillocheFrame";

export interface SpecimenLabels {
  issuer: string;
  title: string;
  awardedTo: string;
  reason: string;
  signatory: string;
  number: string;
  scan: string;
}

interface CertificateSpecimenProps {
  labels: SpecimenLabels;
  name: string;
  number: string;
  /** SVG markup of the QR code, generated on the server from a fixed URL (not user data). */
  qrSvg: string;
  /** Changes whenever the row changes, so the name and number fade in again. */
  revision: number;
  /** Numbered markers on the certificate number (1) and the QR code (2), for "where is it?" guides. */
  callouts?: boolean;
}

/** Small numbered pin placed on a part of the specimen. Decorative: the legend next to it is the text. */
function Callout({ n, className }: { n: number; className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute grid size-[clamp(1rem,2.2vw,1.35rem)] place-items-center rounded-full bg-brand-strong font-sans text-[clamp(0.55rem,1.1vw,0.72rem)] font-bold text-brand-on ring-2 ring-paper ${className}`}
    >
      {n}
    </span>
  );
}

/**
 * An example certificate drawn with HTML and SVG (not an image), so it stays sharp and translated.
 * It is always light, like paper, also in dark mode (`theme-light`).
 */
export function CertificateSpecimen({
  labels,
  name,
  number,
  qrSvg,
  revision,
  callouts = false,
}: CertificateSpecimenProps) {
  return (
    <div className="theme-light relative aspect-[297/210] w-full overflow-hidden rounded-[3px] bg-paper text-ink shadow-[0_1px_2px_rgb(14_42_71/0.08),0_24px_48px_-12px_rgb(14_42_71/0.28)] ring-1 ring-line">
      <GuillocheFrame className="absolute inset-0 h-full w-full text-brand/45" />

      <div className="absolute inset-[11%] flex flex-col items-center text-center">
        <p className="text-[clamp(0.5rem,1.1vw,0.7rem)] font-semibold tracking-wide text-ink-soft">
          {labels.issuer}
        </p>
        <p className="mt-[2%] font-display text-[clamp(0.95rem,2.6vw,1.75rem)] font-bold leading-tight text-ink">
          {labels.title}
        </p>
        <p className="mt-[3%] text-[clamp(0.5rem,1vw,0.7rem)] italic text-ink-soft">
          {labels.awardedTo}
        </p>
        <p
          key={revision}
          className="mt-[1.5%] font-display text-[clamp(1.1rem,3.2vw,2.15rem)] font-bold leading-tight text-brand-strong animate-in fade-in slide-in-from-bottom-1 duration-500 motion-reduce:animate-none"
        >
          {name}
        </p>
        <span className="mt-[1.5%] h-px w-[46%] bg-ink/25" aria-hidden="true" />
        <p className="mt-[3%] max-w-[34ch] text-[clamp(0.5rem,1vw,0.7rem)] leading-snug text-ink-soft">
          {labels.reason}
        </p>

        <div className="mt-auto flex w-full items-end justify-between text-left">
          <div className="w-[34%]">
            <span className="block h-px w-full bg-ink/30" aria-hidden="true" />
            <p className="mt-1 text-[clamp(0.45rem,0.9vw,0.62rem)] text-ink-soft">
              {labels.signatory}
            </p>
          </div>
          <div className="flex items-end gap-[6%] text-right">
            <div>
              <p className="text-[clamp(0.42rem,0.85vw,0.58rem)] text-ink-soft">{labels.scan}</p>
              <p
                key={revision}
                className={`relative font-mono text-[clamp(0.45rem,0.9vw,0.62rem)] tabular-nums text-ink animate-in fade-in duration-500 motion-reduce:animate-none ${callouts ? "mt-[0.6em] rounded-sm outline outline-2 outline-offset-2 outline-brand" : ""}`}
              >
                {labels.number} {number}
                {callouts && <Callout n={1} className="-left-[1.9em] top-1/2 -translate-y-1/2" />}
              </p>
            </div>
            <div className="relative shrink-0">
              <div
                className={`aspect-square w-[clamp(2rem,6vw,3.6rem)] [&>svg]:h-full [&>svg]:w-full ${callouts ? "rounded-sm outline outline-2 outline-offset-2 outline-brand" : ""}`}
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
              {callouts && <Callout n={2} className="-right-2.5 -top-2.5" />}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
