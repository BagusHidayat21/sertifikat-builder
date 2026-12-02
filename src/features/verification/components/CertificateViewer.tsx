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
 * The certificate image, one side at a time. With a back page a small switch shows "Front | Back",
 * so the page stays short instead of stacking two large images.
 */
export function CertificateViewer({ sides, alt, portrait, labels }: CertificateViewerProps) {
  const [active, setActive] = useState(0);
  const current = sides[active] ?? sides[0];

  return (
    // Portrait certificates get a narrower column, so the switch and link line up with the paper.
    <div className={cn(portrait && "mx-auto max-w-[26rem]")}>
      {sides.length > 1 && (
        <div
          role="group"
          aria-label={labels.sides}
          className="mb-4 inline-flex rounded-[10px] border border-line bg-surface p-1"
        >
          {sides.map((side, index) => (
            <button
              key={side.src}
              type="button"
              aria-pressed={index === active}
              onClick={() => setActive(index)}
              className="h-9 rounded-[7px] px-4 text-sm font-semibold text-ink-soft transition-colors hover:text-ink aria-pressed:bg-paper aria-pressed:text-ink aria-pressed:shadow-[0_1px_2px_rgb(14_42_71/0.12)]"
            >
              {side.label}
            </button>
          ))}
        </div>
      )}

      <div
        className={cn(
          "relative overflow-hidden rounded-[3px] bg-paper shadow-[0_1px_2px_rgb(14_42_71/0.08),0_24px_48px_-20px_rgb(14_42_71/0.35)] ring-1 ring-line",
          portrait ? "aspect-[210/297]" : "aspect-[297/210]",
        )}
      >
        {sides.map((side, index) => (
          <Image
            key={side.src}
            src={side.src}
            alt={sides.length > 1 ? `${alt} (${side.label})` : alt}
            fill
            sizes="(min-width: 1024px) 40rem, 100vw"
            // At most two sides: load the back right away, so switching never shows an empty frame.
            priority={index === 0}
            loading={index === 0 ? undefined : "eager"}
            hidden={index !== active}
            className="object-contain motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200"
          />
        ))}
      </div>

      <a
        href={current.src}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-strong underline-offset-4 hover:underline"
      >
        {labels.fullSize}
        <ExternalLink className="size-3.5" aria-hidden="true" />
      </a>
    </div>
  );
}
