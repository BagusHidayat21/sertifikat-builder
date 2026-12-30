"use client";

import { Lock } from "lucide-react";
import { Label } from "@/components/ui/label";
import { plainTextToRichText, richTextToPlainText, type TextSpan } from "@/types/rich-text";
import { RichTextEditor } from "@/features/templates/components/editor/RichTextEditor";
import type { TextLayer } from "@/features/templates/hooks/useConfigurePage";
import { SYSTEM_VARIABLES } from "@/features/templates/system-variables";
import type { RichTextSelection } from "./rich-text-style";

interface TextLayerDefaultTextProps {
  selectedLayer: TextLayer;
  setRichTextSelection: (sel: RichTextSelection) => void;
  updateLayer: (id: string, updates: Partial<TextLayer>) => void;
  setPreviewTexts: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  t: (key: string) => string;
}

export function TextLayerDefaultText({
  selectedLayer,
  setRichTextSelection,
  updateLayer,
  setPreviewTexts,
  t,
}: TextLayerDefaultTextProps) {
  return (
    <div className="space-y-2 rounded-xl border border-line bg-surface/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <Label className="text-xs font-semibold text-ink">{t("configure.defaultText")}</Label>
        <label className="flex cursor-pointer items-center gap-1.5">
          <input
            type="checkbox"
            checked={selectedLayer.useDefaultText || false}
            onChange={(e) => updateLayer(selectedLayer.id, { useDefaultText: e.target.checked })}
            className="size-3.5 rounded accent-brand"
          />
          <span className="text-xs font-medium text-ink-soft">{t("configure.use")}</span>
        </label>
      </div>
      <RichTextEditor
        key={selectedLayer.id}
        value={
          selectedLayer.richText ||
          plainTextToRichText(selectedLayer.defaultText || "", {
            fontWeight: selectedLayer.fontWeight,
            fontFamily: selectedLayer.fontFamily,
            fontStyle: selectedLayer.fontStyle as TextSpan["fontStyle"],
            textTransform: selectedLayer.textTransform,
            color: selectedLayer.color,
          })
        }
        defaultStyle={{
          fontWeight: selectedLayer.fontWeight,
          fontFamily: selectedLayer.fontFamily,
          fontStyle: selectedLayer.fontStyle as TextSpan["fontStyle"],
          textTransform: selectedLayer.textTransform,
          fontSize: selectedLayer.fontSize,
          color: selectedLayer.color,
        }}
        onChange={(richText) => {
          const plainText = richTextToPlainText(richText);
          updateLayer(selectedLayer.id, {
            richText,
            defaultText: plainText,
            hasInlineFormatting: true,
          });
          setPreviewTexts((prev) => ({ ...prev, [selectedLayer.id]: plainText }));
        }}
        onSelectionChange={(start, end) => setRichTextSelection({ start, end })}
        className="h-auto min-h-9 rounded-lg border border-line bg-paper px-3 py-2 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-brand/40"
        style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}
      />

      <div className="space-y-1.5 pt-1">
        <p className="text-[0.6875rem] font-semibold text-ink-soft">
          {t("configure.systemVars.title")}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {SYSTEM_VARIABLES.map((item) => (
            <button
              key={item.key}
              type="button"
              title={item.readOnly ? t("configure.systemVars.readOnlyHint") : t(item.labelKey)}
              onClick={() => {
                const current = selectedLayer.defaultText ?? "";
                const separator = current && !/\s$/.test(current) ? " " : "";
                const nextText = `${current}${separator}${item.token}`;
                const nextRich = [
                  ...(selectedLayer.richText ??
                    plainTextToRichText(current, {
                      fontWeight: selectedLayer.fontWeight,
                      fontFamily: selectedLayer.fontFamily,
                      fontStyle: selectedLayer.fontStyle as TextSpan["fontStyle"],
                      textTransform: selectedLayer.textTransform,
                      color: selectedLayer.color,
                    })),
                  {
                    text: `${separator}${item.token}`,
                    fontWeight: selectedLayer.fontWeight,
                    fontFamily: selectedLayer.fontFamily,
                    fontStyle: selectedLayer.fontStyle as TextSpan["fontStyle"],
                    textTransform: selectedLayer.textTransform,
                    color: selectedLayer.color,
                  },
                ];
                updateLayer(selectedLayer.id, {
                  defaultText: nextText,
                  richText: nextRich,
                  useDefaultText: true,
                  hasInlineFormatting: true,
                });
                setPreviewTexts((prev) => ({ ...prev, [selectedLayer.id]: nextText }));
              }}
              className="inline-flex items-center gap-1 rounded-md border border-line bg-paper px-2 py-1 text-[0.6875rem] font-medium text-ink transition-colors hover:border-brand/50 hover:bg-brand/5 hover:text-brand-strong"
            >
              {item.readOnly && <Lock className="size-3 text-brand" aria-hidden="true" />}
              <span>{t(item.labelKey)}</span>
            </button>
          ))}
        </div>
        <p className="text-[0.6875rem] leading-snug text-ink-soft">
          {t("configure.systemVars.hint")}
        </p>
      </div>
    </div>
  );
}
