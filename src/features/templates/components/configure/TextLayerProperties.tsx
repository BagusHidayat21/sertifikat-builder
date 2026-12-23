"use client";
import { AlignCenterHorizontal, AlignCenterVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { STANDARD_CANVAS_WIDTH, STANDARD_CANVAS_HEIGHT } from "@/lib/constants/canvas";
import {
  plainTextToRichText,
  applyStyleToRange,
  richTextToPlainText,
  getCommonStyleValue,
  hasMixedStyle,
  type TextSpan,
} from "@/types/rich-text";
import { RichTextEditor } from "@/features/templates/components/editor/RichTextEditor";
import {
  FontWeightSelect,
  FontFamilySelect,
  FontStyleSelect,
  TextTransformSelect,
} from "@/features/templates/components/editor/MixedStyleSelect";
import type { TextLayer } from "@/features/templates/hooks/useConfigurePage";

interface TextLayerPropertiesProps {
  selectedLayer: TextLayer;
  templateImageDimensions: { width: number; height: number } | null;
  richTextSelection: { start: number; end: number };
  setRichTextSelection: (sel: { start: number; end: number }) => void;
  updateLayer: (id: string, updates: Partial<TextLayer>) => void;
  onCenter?: (axis: "x" | "y") => void;
  setPreviewTexts: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  t: (key: string) => string;
}

export function TextLayerProperties({
  selectedLayer,
  templateImageDimensions,
  richTextSelection,
  setRichTextSelection,
  updateLayer,
  onCenter,
  setPreviewTexts,
  t,
}: TextLayerPropertiesProps) {
  const fontSizeDisplay = Math.round(selectedLayer.fontSize * 10) / 10;
  const maxWidthDisplay = Math.round(selectedLayer.maxWidth || 0);
  const labelClass = "mb-1 block text-xs font-medium text-ink-soft";
  const inputClass = "h-9 w-full rounded-lg text-xs";
  const selectClass = "h-9 w-full rounded-lg border-line bg-paper text-xs text-ink";
  const showAlign = !["certificate_no", "issue_date"].includes(selectedLayer.id);

  return (
    <div className="shrink-0 space-y-3 border-t border-line pt-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="truncate text-xs font-semibold uppercase tracking-wide text-ink">
          {selectedLayer.id}
        </h3>
      </div>

      {/* Default Text with Rich Text Formatting - For custom layers only */}
      {!["name", "certificate_no", "issue_date"].includes(selectedLayer.id) && (
        <div className="space-y-2 rounded-xl border border-line bg-surface/60 p-3">
          <div className="flex items-center justify-between gap-2">
            <Label className="text-xs font-semibold text-ink">{t("configure.defaultText")}</Label>
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={selectedLayer.useDefaultText || false}
                onChange={(e) =>
                  updateLayer(selectedLayer.id, { useDefaultText: e.target.checked })
                }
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
        </div>
      )}

      {/* Position */}
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label className={labelClass}>{t("configure.xPosition")}</Label>
            <Input
              type="number"
              value={Math.round(
                (selectedLayer.xPercent !== undefined && selectedLayer.xPercent !== null
                  ? selectedLayer.xPercent
                  : (selectedLayer.x || 0) / STANDARD_CANVAS_WIDTH) *
                  (templateImageDimensions?.width || STANDARD_CANVAS_WIDTH),
              )}
              onChange={(e) => {
                const newX = parseInt(e.target.value) || 0;
                const templateWidth = templateImageDimensions?.width || STANDARD_CANVAS_WIDTH;
                updateLayer(selectedLayer.id, { x: newX, xPercent: newX / templateWidth });
              }}
              className={inputClass}
            />
          </div>
          <div>
            <Label className={labelClass}>{t("configure.yPosition")}</Label>
            <Input
              type="number"
              value={Math.round(
                (selectedLayer.yPercent !== undefined && selectedLayer.yPercent !== null
                  ? selectedLayer.yPercent
                  : (selectedLayer.y || 0) / STANDARD_CANVAS_HEIGHT) *
                  (templateImageDimensions?.height || STANDARD_CANVAS_HEIGHT),
              )}
              onChange={(e) => {
                const newY = parseInt(e.target.value) || 0;
                const templateHeight = templateImageDimensions?.height || STANDARD_CANVAS_HEIGHT;
                updateLayer(selectedLayer.id, { y: newY, yPercent: newY / templateHeight });
              }}
              className={inputClass}
            />
          </div>
        </div>
        {onCenter && (
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onCenter("x")}
              className="h-8 gap-1.5 rounded-lg text-xs"
              title={t("configure.centerHorizontal")}
            >
              <AlignCenterHorizontal className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{t("configure.centerHorizontal")}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onCenter("y")}
              className="h-8 gap-1.5 rounded-lg text-xs"
              title={t("configure.centerVertical")}
            >
              <AlignCenterVertical className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{t("configure.centerVertical")}</span>
            </Button>
          </div>
        )}
      </div>

      {/* Font Size & Color */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label className={labelClass}>{t("configure.fontSize")} (px)</Label>
          <Input
            type="number"
            step="0.5"
            value={fontSizeDisplay}
            onChange={(e) => {
              const newSize = parseFloat(e.target.value) || 12;
              const currentRichText =
                selectedLayer.richText ||
                plainTextToRichText(selectedLayer.defaultText || "", {
                  fontWeight: selectedLayer.fontWeight,
                  fontFamily: selectedLayer.fontFamily,
                });
              const newRichText = currentRichText.map((span: TextSpan) => {
                const spanWithoutFontSize = { ...span };
                delete spanWithoutFontSize.fontSize;
                return spanWithoutFontSize;
              });
              updateLayer(selectedLayer.id, { fontSize: newSize, richText: newRichText });
            }}
            className={inputClass}
          />
        </div>
        <div>
          <Label className={labelClass}>{t("configure.textColor")}</Label>
          <div className="flex items-center gap-1.5">
            <input
              type="color"
              value={selectedLayer.color || "#000000"}
              onChange={(e) => {
                const newColor = e.target.value;
                const currentRichText =
                  selectedLayer.richText ||
                  plainTextToRichText(selectedLayer.defaultText || "", {
                    fontWeight: selectedLayer.fontWeight,
                    fontFamily: selectedLayer.fontFamily,
                    color: selectedLayer.color,
                  });
                const newRichText = currentRichText.map((span: TextSpan) => ({
                  ...span,
                  color: newColor,
                }));
                updateLayer(selectedLayer.id, { color: newColor, richText: newRichText });
              }}
              className="h-9 w-10 shrink-0 cursor-pointer rounded-lg border border-line bg-paper p-0.5"
            />
            <Input
              type="text"
              value={selectedLayer.color || "#000000"}
              onChange={(e) => {
                const newColor = e.target.value;
                const currentRichText =
                  selectedLayer.richText ||
                  plainTextToRichText(selectedLayer.defaultText || "", {
                    fontWeight: selectedLayer.fontWeight,
                    fontFamily: selectedLayer.fontFamily,
                    color: selectedLayer.color,
                  });
                const newRichText = currentRichText.map((span: TextSpan) => ({
                  ...span,
                  color: newColor,
                }));
                updateLayer(selectedLayer.id, { color: newColor, richText: newRichText });
              }}
              className="h-9 min-w-0 flex-1 rounded-lg font-mono text-xs"
            />
          </div>
        </div>
      </div>

      {/* Font Family & Weight */}
      <div className="grid grid-cols-2 gap-2">
        <div className="min-w-0">
          <Label className={labelClass}>{t("configure.fontFamily")}</Label>
          <FontFamilySelect
            value={(() => {
              const currentRichText =
                selectedLayer.richText || plainTextToRichText(selectedLayer.defaultText || "");
              const { start, end } = richTextSelection;
              if (start !== end) {
                const commonValue = getCommonStyleValue(currentRichText, start, end, "fontFamily");
                return commonValue === "mixed" ? "mixed" : commonValue || selectedLayer.fontFamily;
              }
              if (selectedLayer.richText && selectedLayer.richText.length > 1) {
                if (hasMixedStyle(currentRichText, "fontFamily")) return "mixed";
              }
              return selectedLayer.fontFamily;
            })()}
            onValueChange={(value) => {
              const currentRichText =
                selectedLayer.richText ||
                plainTextToRichText(selectedLayer.defaultText || "", {
                  fontWeight: selectedLayer.fontWeight,
                  fontFamily: selectedLayer.fontFamily,
                });
              const { start, end } = richTextSelection;
              if (start === end) {
                const newRichText = currentRichText.map((span: TextSpan) => ({
                  ...span,
                  fontFamily: value,
                }));
                updateLayer(selectedLayer.id, { fontFamily: value, richText: newRichText });
              } else {
                const newRichText = applyStyleToRange(currentRichText, start, end, {
                  fontFamily: value,
                });
                const plainText = richTextToPlainText(newRichText);
                updateLayer(selectedLayer.id, {
                  richText: newRichText,
                  defaultText: plainText,
                  hasInlineFormatting: true,
                });
                setPreviewTexts((prev) => ({ ...prev, [selectedLayer.id]: plainText }));
              }
            }}
            className={selectClass}
          />
        </div>
        <div className="min-w-0">
          <Label className={labelClass}>{t("configure.weight")}</Label>
          <FontWeightSelect
            value={(() => {
              const currentRichText =
                selectedLayer.richText || plainTextToRichText(selectedLayer.defaultText || "");
              const { start, end } = richTextSelection;
              if (start !== end) {
                const commonValue = getCommonStyleValue(currentRichText, start, end, "fontWeight");
                return commonValue === "mixed"
                  ? "mixed"
                  : commonValue || selectedLayer.fontWeight || "normal";
              }
              if (selectedLayer.richText && selectedLayer.richText.length > 1) {
                if (hasMixedStyle(currentRichText, "fontWeight")) return "mixed";
              }
              return selectedLayer.fontWeight || "normal";
            })()}
            onValueChange={(value) => {
              const currentRichText =
                selectedLayer.richText ||
                plainTextToRichText(selectedLayer.defaultText || "", {
                  fontWeight: selectedLayer.fontWeight,
                  fontFamily: selectedLayer.fontFamily,
                });
              const { start, end } = richTextSelection;
              if (start === end) {
                const newRichText = currentRichText.map((span: TextSpan) => ({
                  ...span,
                  fontWeight: value,
                }));
                updateLayer(selectedLayer.id, { fontWeight: value, richText: newRichText });
              } else {
                const newRichText = applyStyleToRange(currentRichText, start, end, {
                  fontWeight: value,
                });
                const plainText = richTextToPlainText(newRichText);
                updateLayer(selectedLayer.id, {
                  richText: newRichText,
                  defaultText: plainText,
                  hasInlineFormatting: true,
                });
                setPreviewTexts((prev) => ({ ...prev, [selectedLayer.id]: plainText }));
              }
            }}
            className={selectClass}
          />
        </div>
      </div>

      {/* Font Style & Text Align */}
      <div className={showAlign ? "grid grid-cols-2 gap-2" : "grid grid-cols-1 gap-2"}>
        <div className="min-w-0">
          <Label className={labelClass}>{t("configure.fontStyle")}</Label>
          <FontStyleSelect
            value={(() => {
              const currentRichText =
                selectedLayer.richText || plainTextToRichText(selectedLayer.defaultText || "");
              const { start, end } = richTextSelection;
              if (start !== end) {
                const commonValue = getCommonStyleValue(currentRichText, start, end, "fontStyle");
                return commonValue === "mixed"
                  ? "mixed"
                  : commonValue || selectedLayer.fontStyle || "normal";
              }
              if (selectedLayer.richText && selectedLayer.richText.length > 1) {
                if (hasMixedStyle(currentRichText, "fontStyle")) return "mixed";
              }
              return selectedLayer.fontStyle || "normal";
            })()}
            onValueChange={(value) => {
              const currentRichText =
                selectedLayer.richText ||
                plainTextToRichText(selectedLayer.defaultText || "", {
                  fontStyle: selectedLayer.fontStyle as TextSpan["fontStyle"],
                  fontFamily: selectedLayer.fontFamily,
                });
              const { start, end } = richTextSelection;
              if (start === end) {
                const newRichText = currentRichText.map((span: TextSpan) => ({
                  ...span,
                  fontStyle: value as TextSpan["fontStyle"],
                }));
                updateLayer(selectedLayer.id, {
                  fontStyle: value as TextLayer["fontStyle"],
                  richText: newRichText,
                });
              } else {
                const newRichText = applyStyleToRange(currentRichText, start, end, {
                  fontStyle: value as TextSpan["fontStyle"],
                });
                const plainText = richTextToPlainText(newRichText);
                updateLayer(selectedLayer.id, {
                  richText: newRichText,
                  defaultText: plainText,
                  hasInlineFormatting: true,
                });
                setPreviewTexts((prev) => ({ ...prev, [selectedLayer.id]: plainText }));
              }
            }}
            className={selectClass}
          />
        </div>
        {showAlign && (
          <div className="min-w-0">
            <Label className={labelClass}>{t("configure.textAlign")}</Label>
            <Select
              value={selectedLayer.textAlign || "left"}
              onValueChange={(value) =>
                updateLayer(selectedLayer.id, { textAlign: value as TextLayer["textAlign"] })
              }
            >
              <SelectTrigger className={selectClass}>
                <SelectValue placeholder={t("configure.textAlign")} />
              </SelectTrigger>
              <SelectContent className="border border-line bg-paper text-ink">
                <SelectItem value="left">{t("configure.left")}</SelectItem>
                <SelectItem value="center">{t("configure.center")}</SelectItem>
                <SelectItem value="right">{t("configure.right")}</SelectItem>
                <SelectItem value="justify">{t("configure.justify")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {/* Text Case (Capitalization) */}
      <div>
        <Label className={labelClass}>{t("configure.textCase")}</Label>
        <TextTransformSelect
          value={(() => {
            const isRequiredPlain = ["name", "certificate_no", "issue_date"].includes(
              selectedLayer.id,
            );
            if (isRequiredPlain) return selectedLayer.textTransform || "none";
            const currentRichText =
              selectedLayer.richText || plainTextToRichText(selectedLayer.defaultText || "");
            const { start, end } = richTextSelection;
            if (start !== end) {
              const commonValue = getCommonStyleValue(currentRichText, start, end, "textTransform");
              return commonValue === "mixed"
                ? "mixed"
                : commonValue || selectedLayer.textTransform || "none";
            }
            if (selectedLayer.richText && selectedLayer.richText.length > 1) {
              if (hasMixedStyle(currentRichText, "textTransform")) return "mixed";
            }
            return selectedLayer.textTransform || "none";
          })()}
          options={[
            { value: "none", label: t("configure.case.none") },
            { value: "sentence", label: t("configure.case.sentence") },
            { value: "uppercase", label: t("configure.case.uppercase") },
            { value: "lowercase", label: t("configure.case.lowercase") },
            { value: "capitalize", label: t("configure.case.capitalize") },
          ]}
          placeholder={t("configure.textCase")}
          onValueChange={(value) => {
            const nextTransform = value as TextSpan["textTransform"];
            const isRequiredPlain = ["name", "certificate_no", "issue_date"].includes(
              selectedLayer.id,
            );
            if (isRequiredPlain) {
              updateLayer(selectedLayer.id, { textTransform: nextTransform });
              return;
            }
            const currentRichText =
              selectedLayer.richText ||
              plainTextToRichText(selectedLayer.defaultText || "", {
                fontWeight: selectedLayer.fontWeight,
                fontFamily: selectedLayer.fontFamily,
                fontStyle: selectedLayer.fontStyle as TextSpan["fontStyle"],
                textTransform: selectedLayer.textTransform,
                color: selectedLayer.color,
              });
            const { start, end } = richTextSelection;
            if (start === end) {
              const newRichText = currentRichText.map((span: TextSpan) => ({
                ...span,
                textTransform: nextTransform,
              }));
              updateLayer(selectedLayer.id, {
                textTransform: nextTransform,
                richText: newRichText,
              });
            } else {
              const newRichText = applyStyleToRange(currentRichText, start, end, {
                textTransform: nextTransform,
              });
              const plainText = richTextToPlainText(newRichText);
              updateLayer(selectedLayer.id, {
                richText: newRichText,
                defaultText: plainText,
                hasInlineFormatting: true,
              });
              setPreviewTexts((prev) => ({ ...prev, [selectedLayer.id]: plainText }));
            }
          }}
          className={selectClass}
        />
      </div>

      {/* Line Height, Letter Spacing & Max Width */}
      <div className="grid grid-cols-3 items-end gap-2">
        <div className="min-w-0">
          <Label className={labelClass}>{t("configure.lineHeight")}</Label>
          <Input
            type="number"
            step="0.1"
            value={selectedLayer.lineHeight || 1.2}
            onChange={(e) =>
              updateLayer(selectedLayer.id, { lineHeight: parseFloat(e.target.value) || 1.2 })
            }
            className={inputClass}
          />
        </div>
        <div className="min-w-0">
          <Label className={labelClass}>{t("configure.letterSpacing")}</Label>
          <Input
            type="number"
            step="0.1"
            value={selectedLayer.letterSpacing ?? 0}
            onChange={(e) => {
              const raw = e.target.value;
              const parsed = raw === "" ? undefined : parseFloat(raw);
              updateLayer(selectedLayer.id, {
                letterSpacing: Number.isFinite(parsed as number) ? (parsed as number) : 0,
              });
            }}
            className={inputClass}
          />
        </div>
        <div className="min-w-0">
          <Label className={labelClass}>{t("configure.maxWidth")}</Label>
          <Input
            type="number"
            value={maxWidthDisplay}
            onChange={(e) =>
              updateLayer(selectedLayer.id, { maxWidth: parseInt(e.target.value) || 0 })
            }
            className={inputClass}
          />
        </div>
      </div>
    </div>
  );
}
