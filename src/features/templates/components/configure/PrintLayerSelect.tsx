"use client";

import type { PrintLayer } from "@/types/template-layout";
import { cn } from "@/lib/utils";

interface PrintLayerSelectProps {
  value: PrintLayer;
  onChange: (value: PrintLayer) => void;
  t: (key: string) => string;
}

const OPTIONS: PrintLayer[] = ["overlay", "preprinted"];

/** Whether the selected layer is printed on pre-printed paper or is part of the paper already. */
export function PrintLayerSelect({ value, onChange, t }: PrintLayerSelectProps) {
  return (
    <fieldset className="rounded-lg border border-line px-3 pb-3 pt-1">
      <legend className="px-1 text-xs font-semibold text-ink">{t("app.editor.layer.label")}</legend>
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-surface p-0.5">
        {OPTIONS.map((option) => (
          <label
            key={option}
            className={cn(
              "cursor-pointer rounded-md px-2 py-1.5 text-center text-xs font-semibold transition-colors",
              "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand",
              value === option ? "bg-paper text-ink shadow-sm" : "text-ink-soft hover:text-ink",
            )}
          >
            <input
              type="radio"
              className="sr-only"
              checked={value === option}
              onChange={() => onChange(option)}
            />
            {t(`app.editor.layer.${option}`)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
