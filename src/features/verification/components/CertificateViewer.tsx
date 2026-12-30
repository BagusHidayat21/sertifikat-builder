"use client";

import { ExternalLink } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

export interface CertificateSide {
  src: string;
  label: string;
}

interface CertificateViewerProps {
  sides: CertificateSide[];
  alt: string;
  portrait: boolean;
  labels: { sides: string; fullSize: string };
}

/**
 * Clean flat gallery frame for the certificate sheet:
 * - Compact top bar for Front/Back switch (when 2 sides exist) and Full-size link
 * - Neutral `bg-surface` mat with 1px hairline border; zero gradients or decorative glow
 * - Always `theme-light` paper frame so certificate artwork renders accurately in dark mode
 */
export function CertificateViewer({ sides, alt, portrait, labels }: CertificateViewerProps) {
  const [active, setActive] = useState(0);
  const current = sides[active] ?? sides[0];

  return (
    <div className="rounded-xl border border-line bg-surface p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {sides.length > 1 ? (
          <div
            role="group"
            aria-label={labels.sides}
            className="inline-flex items-center gap-0.5 rounded-lg border border-line bg-paper p-0.5"
          >
            {sides.map((side, index) => (
              <button
                key={side.src}
                type="button"
                aria-pressed={index === active}
                onClick={() => setActive(index)}
                className="h-8 rounded-md px-3 text-xs font-semibold text-ink-soft transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 aria-pressed:bg-brand-strong aria-pressed:text-brand-on sm:text-[0.8125rem]"
              >
                {side.label}
              </button>
            ))}
          </div>
        ) : (
          <span className="text-xs font-medium text-ink-soft">{current.label}</span>
        )}

        <a
          href={current.src}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft transition-colors hover:text-brand-strong sm:text-[0.8125rem]"
        >
          <span>{labels.fullSize}</span>
          <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
        </a>
      </div>

      <div className={cn(portrait && "mx-auto max-w-[26rem]")}>
        <div
          className={cn(
            "theme-light relative overflow-hidden rounded-[3px] bg-paper shadow-[0_10px_28px_-14px_rgb(11_18_32/0.22)] ring-1 ring-line",
            portrait ? "aspect-[210/297]" : "aspect-[297/210]",
          )}
        >
          {sides.map((side, index) => (
            <Image
              key={side.src}
              src={side.src}
              alt={sides.length > 1 ? `${alt} (${side.label})` : alt}
              fill
              sizes="(min-width: 1024px) 46rem, 100vw"
              // At most two sides: load the back right away, so switching never shows an empty frame.
              priority={index === 0}
              loading={index === 0 ? undefined : "eager"}
              hidden={index !== active}
              className="object-contain motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-150"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
