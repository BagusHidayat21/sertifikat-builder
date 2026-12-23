"use client";

import { AlertTriangle } from "lucide-react";
import type { PrintLayer } from "@/types/template-layout";
import { cn } from "@/lib/utils";

interface PrintLayerSelectProps {
  value: PrintLayer;
  onChange: (value: PrintLayer) => void;
  /** Dynamic `{variable}` names in this layer (if any) — cannot physically be pre-printed on blank paper. */
  dynamicVariables?: string[];
  t: (key: string) => string;
}

const OPTIONS: PrintLayer[] = ["overlay", "preprinted"];

/** Whether the selected layer is printed on pre-printed paper or is part of the paper already. */
export function PrintLayerSelect({ value, onChange, dynamicVariables, t }: PrintLayerSelectProps) {
  const hasDynamic = Boolean(dynamicVariables && dynamicVariables.length > 0);

  return (
    <fieldset className="shrink-0 rounded-xl border border-line px-3 pb-3 pt-1">
      <legend className="px-1 text-xs font-semibold text-ink">{t("app.editor.layer.label")}</legend>
      <div role="radiogroup" className="grid grid-cols-2 gap-1 rounded-lg bg-surface p-0.5">
        {OPTIONS.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={value === option}
            onClick={() => onChange(option)}
            className={cn(
              "cursor-pointer rounded-md px-2 py-1.5 text-center text-xs font-semibold transition-colors",
              "focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand",
              value === option ? "bg-paper text-ink shadow-sm" : "text-ink-soft hover:text-ink",
            )}
          >
            {t(`app.editor.layer.${option}`)}
          </button>
        ))}
      </div>
      {value === "preprinted" && hasDynamic && (
        <div
          role="alert"
          className="mt-2.5 flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 p-2.5 text-xs text-ink"
        >
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
          <div className="space-y-1.5">
            <p>
              {t("app.editor.layer.dynamicWarning").replace(
                "{vars}",
                dynamicVariables!.map((v) => `{${v}}`).join(", "),
              )}
            </p>
            <button
              type="button"
              onClick={() => onChange("overlay")}
              className="font-semibold text-brand-strong underline-offset-4 hover:underline"
            >
              {t("app.editor.layer.switchToOverlay")}
            </button>
          </div>
        </div>
      )}
    </fieldset>
  );
}
