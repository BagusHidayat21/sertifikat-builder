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
                className="font-mono text-[clamp(0.45rem,0.9vw,0.62rem)] tabular-nums text-ink animate-in fade-in duration-500 motion-reduce:animate-none"
              >
                {labels.number} {number}
              </p>
            </div>
            <div
              className="aspect-square w-[clamp(2rem,6vw,3.6rem)] shrink-0 [&>svg]:h-full [&>svg]:w-full"
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
