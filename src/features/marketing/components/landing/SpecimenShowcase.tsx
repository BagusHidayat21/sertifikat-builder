"use client";

import { useEffect, useState } from "react";
import type { SpecimenRow } from "../../content";
import { CertificateSpecimen, type SpecimenLabels } from "./CertificateSpecimen";
import { ParticipantSheet, type SheetLabels } from "./ParticipantSheet";

const INTERVAL_MS = 2600;

interface SpecimenShowcaseProps {
  rows: SpecimenRow[];
  certificateLabels: SpecimenLabels;
  sheetLabels: SheetLabels;
  caption: string;
  qrSvg: string;
}

/**
 * The hero picture: one certificate design, filled row by row from the participant file.
 * Stops on the first row for visitors who prefer reduced motion, and pauses in background tabs.
 */
export function SpecimenShowcase({
  rows,
  certificateLabels,
  sheetLabels,
  caption,
  qrSvg,
}: SpecimenShowcaseProps) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setIndex((current) => (current + 1) % rows.length);
    }, INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [rows.length]);

  const row = rows[index];

  return (
    <figure className="relative mx-auto w-full max-w-xl sm:pb-36 lg:max-w-none">
      <CertificateSpecimen
        labels={certificateLabels}
        name={row.name}
        number={row.number}
        qrSvg={qrSvg}
        revision={index}
      />
      {/* Phones: the sheet sits under the certificate, overlapping only its signature corner. */}
      <div className="relative -mt-10 w-[64%] sm:absolute sm:bottom-0 sm:left-0 sm:mt-0 sm:w-[min(22rem,88%)] lg:-left-10">
        <ParticipantSheet labels={sheetLabels} rows={rows} activeIndex={index} />
      </div>
      <figcaption className="sr-only">{caption}</figcaption>
    </figure>
  );
}
