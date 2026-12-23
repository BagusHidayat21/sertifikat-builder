"use client";

import { ImagePlus } from "lucide-react";
import { useEffect, useState } from "react";

export const TEMPLATE_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
export const TEMPLATE_IMAGE_MAX_BYTES = 15 * 1024 * 1024;

export function TemplatePictureInput({
  label,
  hint,
  file,
  initialSrc,
  onFile,
}: {
  label: string;
  hint: string;
  file: File | null;
  initialSrc?: string | null;
  onFile: (file: File | null) => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const shownPreview = preview ?? initialSrc ?? null;
  return (
    <label className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-dashed border-line transition-colors hover:border-brand focus-within:border-brand">
      <span className="relative grid aspect-[4/3] place-items-center bg-surface">
        {shownPreview ? (
          // A local object URL or same-origin template proxy preview.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={shownPreview}
            alt=""
            className="absolute inset-0 size-full object-contain p-2"
          />
        ) : (
          <ImagePlus
            className="size-7 text-ink-soft group-hover:text-brand-strong"
            aria-hidden="true"
          />
        )}
      </span>
      <span className="border-t border-line px-3 py-2">
        <span className="block text-sm font-semibold text-ink">{label}</span>
        <span className="block truncate text-xs text-ink-soft">{file?.name ?? hint}</span>
      </span>
      <input
        type="file"
        accept={TEMPLATE_IMAGE_TYPES.join(",")}
        className="sr-only"
        onChange={(event) => {
          const next = event.target.files?.[0] ?? null;
          setPreview(next ? URL.createObjectURL(next) : null);
          onFile(next);
        }}
      />
    </label>
  );
}
