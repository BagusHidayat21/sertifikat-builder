"use client";

import { Pause, Play } from "lucide-react";
import type { SpecimenRow } from "../../content";
import { useRowCycle } from "../../hooks/useRowCycle";
import { CertificateSpecimen, type SpecimenLabels } from "./CertificateSpecimen";
import { ParticipantSheet, type SheetLabels } from "./ParticipantSheet";

const INTERVAL_MS = 2600;

/** Rise-in when the page opens: the certificate first, the participant file just after. */
const ENTER =
  "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-4 motion-safe:duration-700 motion-safe:ease-out motion-safe:fill-mode-both";

interface SpecimenShowcaseProps {
  rows: SpecimenRow[];
  certificateLabels: SpecimenLabels;
  sheetLabels: SheetLabels;
  controlLabels: { pause: string; play: string };
  caption: string;
  qrSvg: string;
}

/**
 * The hero picture: one certificate design, filled row by row from the participant file.
 * The timing rules (pause on hover, reduced motion, off screen) live in `useRowCycle`.
 */
export function SpecimenShowcase({
  rows,
  certificateLabels,
  sheetLabels,
  controlLabels,
  caption,
  qrSvg,
}: SpecimenShowcaseProps) {
  const { ref, index, playing, toggle, hoverProps } = useRowCycle<HTMLElement>(
    rows.length,
    INTERVAL_MS,
  );
  const row = rows[index];
  const controlLabel = playing ? controlLabels.pause : controlLabels.play;

  return (
    <figure
      ref={ref}
      {...hoverProps}
      className="relative mx-auto w-full max-w-xl sm:pb-44 lg:max-w-none"
    >
      <div className={ENTER}>
        <CertificateSpecimen
          labels={certificateLabels}
          name={row.name}
          number={row.number}
          qrSvg={qrSvg}
          revision={index}
        />
      </div>
      {/* Phones: the sheet sits under the certificate, overlapping only its signature corner. */}
      <div
        className={`relative -mt-6 w-[78%] sm:absolute sm:bottom-0 sm:left-0 sm:mt-0 sm:w-[min(22rem,88%)] lg:-left-10 ${ENTER} motion-safe:delay-300`}
      >
        <ParticipantSheet
          labels={sheetLabels}
          rows={rows}
          activeIndex={index}
          action={
            <button
              type="button"
              onClick={toggle}
              aria-label={controlLabel}
              title={controlLabel}
              className="-my-1 -mr-1.5 ml-auto flex size-6 items-center justify-center rounded-md text-ink-soft transition-colors hover:bg-paper hover:text-ink"
            >
              {playing ? (
                <Pause className="size-3.5" aria-hidden="true" />
              ) : (
                <Play className="size-3.5" aria-hidden="true" />
              )}
            </button>
          }
        />
      </div>
      <figcaption className="sr-only">{caption}</figcaption>
    </figure>
  );
}
