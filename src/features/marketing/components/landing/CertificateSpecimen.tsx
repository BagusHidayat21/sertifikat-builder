import { rosettePath } from "@/lib/render/guilloche";
import { GuillocheFrame } from "./GuillocheFrame";

/** The seal: two rosettes inside a double ring (viewBox -50..50). */
const sealOuter = rosettePath({ cx: 0, cy: 0, outer: 40, inner: 5, pen: 13, samples: 1200 });
const sealInner = rosettePath({ cx: 0, cy: 0, outer: 21, inner: 3, pen: 7, samples: 900 });

/** A hand-written signature, drawn once (viewBox 0 0 72 28). */
const SIGNATURE =
  "M3 20c4-9 9-15 11-12s-3 12 1 13 6-11 9-12 1 9 4 10 5-8 8-9 2 7 5 7 6-6 9-6 3 4 7 3 7-4 12-5";

export interface SpecimenLabels {
  issuer: string;
  title: string;
  awardedTo: string;
  reason: string;
  signatory: string;
  /** Fictional name under the signature. */
  signatoryName: string;
  /** Place and date of signing. */
  place: string;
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
      className={`absolute grid size-[clamp(1rem,4.12cqw,1.35rem)] place-items-center rounded-full bg-brand-strong font-sans text-[clamp(0.45rem,2.06cqw,0.72rem)] font-bold text-brand-on ring-2 ring-paper ${className}`}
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
    <div className="theme-light relative aspect-[297/210] w-full [container-type:inline-size] overflow-hidden rounded-[3px] bg-paper text-ink shadow-[0_1px_2px_rgb(14_42_71/0.08),0_24px_48px_-12px_rgb(14_42_71/0.28)] ring-1 ring-line">
      <GuillocheFrame className="absolute inset-0 h-full w-full text-brand/45" />

      <div className="absolute inset-[11%] flex flex-col items-center text-center">
        <p className="text-[clamp(0.45rem,2.25cqw,0.8rem)] font-semibold tracking-wide text-ink-soft">
          {labels.issuer}
        </p>
        <p className="mt-[2.5%] font-certificate text-[clamp(0.95rem,5.81cqw,2.15rem)] font-bold leading-tight text-ink">
          {labels.title}
        </p>
        <p className="mt-[4%] text-[clamp(0.45rem,2.06cqw,0.78rem)] italic text-ink-soft">
          {labels.awardedTo}
        </p>
        <p
          key={revision}
          className="mt-[1.5%] font-certificate text-[clamp(1.1rem,7.5cqw,2.7rem)] font-bold leading-tight text-brand-strong animate-in fade-in slide-in-from-bottom-1 duration-500 motion-reduce:animate-none"
        >
          {name}
        </p>
        <span className="mt-[2%] h-px w-[50%] bg-ink/25" aria-hidden="true" />
        <p className="mt-[3.5%] max-w-[40ch] text-[clamp(0.45rem,2.16cqw,0.82rem)] leading-snug text-ink-soft">
          {labels.reason}
        </p>

        <div className="mt-auto grid w-full grid-cols-[1fr_auto_1fr] items-end gap-[4%] text-left">
          <div>
            <p className="hidden text-[clamp(0.38rem,1.59cqw,0.6rem)] text-ink-soft sm:block">
              {labels.place}
            </p>
            <svg
              viewBox="0 0 72 28"
              className="h-[clamp(0.9rem,5.62cqw,2.1rem)] w-auto text-ink/75 sm:mt-[4%]"
              aria-hidden="true"
            >
              <path
                d={SIGNATURE}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </svg>
            <span className="block h-px w-full bg-ink/30" aria-hidden="true" />
            <p className="mt-1 hidden text-[clamp(0.4rem,1.78cqw,0.68rem)] font-semibold text-ink sm:block">
              {labels.signatoryName}
            </p>
            <p className="text-[clamp(0.38rem,1.59cqw,0.6rem)] text-ink-soft">{labels.signatory}</p>
          </div>
          <svg
            viewBox="-50 -50 100 100"
            className="hidden size-[clamp(2.4rem,13.12cqw,4.4rem)] text-brand sm:block"
            aria-hidden="true"
          >
            <circle
              r="48"
              fill="currentColor"
              fillOpacity="0.06"
              stroke="currentColor"
              strokeWidth="1.2"
            />
            <circle r="44" fill="none" stroke="currentColor" strokeWidth="0.5" />
            <path
              d={sealOuter}
              fill="none"
              stroke="currentColor"
              strokeWidth="0.45"
              opacity="0.7"
            />
            <path d={sealInner} fill="none" stroke="currentColor" strokeWidth="0.45" />
            <circle r="10" fill="currentColor" />
            <path
              d="M-4.5 0.5l3 3 6-6.5"
              fill="none"
              stroke="rgb(var(--c-paper))"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <div className="flex items-end justify-end gap-[6%] text-right">
            <div>
              <p className="text-[clamp(0.38rem,1.59cqw,0.58rem)] text-ink-soft">{labels.scan}</p>
              <p
                key={revision}
                className={`relative font-mono text-[clamp(0.4rem,1.69cqw,0.62rem)] tabular-nums text-ink animate-in fade-in duration-500 motion-reduce:animate-none ${callouts ? "mt-[0.6em] rounded-sm outline outline-2 outline-offset-2 outline-brand" : ""}`}
              >
                {labels.number} {number}
                {callouts && <Callout n={1} className="-left-[1.9em] top-1/2 -translate-y-1/2" />}
              </p>
            </div>
            <div className="relative shrink-0">
              <div
                className={`aspect-square w-[clamp(2rem,11.25cqw,3.6rem)] [&>svg]:h-full [&>svg]:w-full ${callouts ? "rounded-sm outline outline-2 outline-offset-2 outline-brand" : ""}`}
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
