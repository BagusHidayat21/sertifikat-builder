"use client";

import { ImagePlus } from "lucide-react";
import { useState } from "react";
import { supabaseClient } from "@/lib/supabase/client";
import { generateXIDFilename } from "@/lib/utils/generate-xid";

export const TEMPLATE_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
export const TEMPLATE_IMAGE_MAX_BYTES = 15 * 1024 * 1024;

export async function uploadTemplatePicture(file: File): Promise<string> {
  const extension = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
  const name = generateXIDFilename("tpl", extension);
  const { error } = await supabaseClient.storage
    .from("templates")
    .upload(name, file, { cacheControl: "3600", upsert: false, contentType: file.type });
  if (error) throw new Error(error.message);
  return name;
}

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
          if (preview) URL.revokeObjectURL(preview);
          setPreview(next ? URL.createObjectURL(next) : null);
          onFile(next);
        }}
      />
    </label>
  );
}
