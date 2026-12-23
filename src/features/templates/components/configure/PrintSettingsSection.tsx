"use client";

import { Loader2, Ruler } from "lucide-react";
import { useId } from "react";
import { inputStyles } from "@/components/site/Field";
import { buttonStyles } from "@/components/site/button-styles";
import { MAX_PRINT_OFFSET_MM, resolvePrintSettings } from "@/lib/render/print-mode";
import { cn } from "@/lib/utils";
import type { PrintSettings } from "@/types/template-layout";

interface PrintSettingsSectionProps {
  settings: PrintSettings;
  onChange: (settings: PrintSettings) => void;
  onCalibration: () => void;
  calibrating: boolean;
  t: (key: string) => string;
}

/**
 * Printing on pre-printed paper: black ink and the printer's calibration offset (saved with the
 * layout), plus a one-sheet test page to find that offset.
 */
export function PrintSettingsSection({
  settings,
  onChange,
  onCalibration,
  calibrating,
  t,
}: PrintSettingsSectionProps) {
  const id = useId();
  const resolved = resolvePrintSettings(settings);
  const offset = (key: "offsetXMm" | "offsetYMm", raw: string) => {
    const value = raw.trim() === "" ? 0 : Number(raw.replace(",", "."));
    if (Number.isFinite(value)) onChange({ ...settings, [key]: value });
  };
  const number = cn(inputStyles, "h-9 px-2.5 text-sm");

  return (
    <section className="space-y-3 border-t border-line pt-4">
      <div>
        <h3 className="text-sm font-semibold text-ink">{t("app.editor.print.title")}</h3>
        <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{t("app.editor.print.lead")}</p>
      </div>
      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-ink">{t("app.editor.print.colorLabel")}</p>
        <div role="radiogroup" className="grid grid-cols-2 gap-1 rounded-lg bg-surface p-0.5">
          {[
            { value: false, labelKey: "app.editor.print.color" },
            { value: true, labelKey: "app.editor.print.monochromeOption" },
          ].map((option) => {
            const active = resolved.forceMonochrome === option.value;
            return (
              <button
                key={String(option.value)}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChange({ ...settings, forceMonochrome: option.value })}
                className={cn(
                  "cursor-pointer rounded-md px-2 py-1.5 text-center text-xs font-semibold transition-colors",
                  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand",
                  active ? "bg-paper text-ink shadow-sm" : "text-ink-soft hover:text-ink",
                )}
              >
                {t(option.labelKey)}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-ink-soft">{t("app.editor.print.colorHint")}</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {(["offsetXMm", "offsetYMm"] as const).map((key) => (
          <div key={key}>
            <label htmlFor={`${id}-${key}`} className="text-xs font-semibold text-ink">
              {t(key === "offsetXMm" ? "app.editor.print.offsetX" : "app.editor.print.offsetY")}
            </label>
            <input
              id={`${id}-${key}`}
              type="number"
              inputMode="decimal"
              step={0.1}
              min={-MAX_PRINT_OFFSET_MM}
              max={MAX_PRINT_OFFSET_MM}
              value={resolved[key]}
              onChange={(event) => offset(key, event.target.value)}
              className={cn(number, "mt-1")}
            />
          </div>
        ))}
      </div>
      <p className="text-xs text-ink-soft">{t("app.editor.print.offsetHint")}</p>
      <button
        type="button"
        onClick={onCalibration}
        disabled={calibrating}
        className={cn(buttonStyles({ variant: "secondary", size: "sm" }), "w-full")}
      >
        {calibrating ? (
          <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
        ) : (
          <Ruler aria-hidden="true" />
        )}
        {t("app.editor.print.calibration")}
      </button>
      <p className="text-xs text-ink-soft">{t("app.editor.print.calibrationHint")}</p>
    </section>
  );
}
