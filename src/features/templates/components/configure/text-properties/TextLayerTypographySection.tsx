"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { plainTextToRichText, type TextSpan } from "@/types/rich-text";
import {
  FontFamilySelect,
  FontStyleSelect,
  FontWeightSelect,
  TextTransformSelect,
} from "@/features/templates/components/editor/MixedStyleSelect";
import type { TextLayer } from "@/features/templates/hooks/useConfigurePage";
import {
  applyLayerColorChange,
  applyRichTextStyleChange,
  resolveRichTextStyleValue,
  type RichTextSelection,
} from "./rich-text-style";

interface TextLayerTypographySectionProps {
  selectedLayer: TextLayer;
  richTextSelection: RichTextSelection;
  updateLayer: (id: string, updates: Partial<TextLayer>) => void;
  setPreviewTexts: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  labelClass: string;
  inputClass: string;
  selectClass: string;
  t: (key: string) => string;
}

export function TextLayerTypographySection({
  selectedLayer,
  richTextSelection,
  updateLayer,
  setPreviewTexts,
  labelClass,
  inputClass,
  selectClass,
  t,
}: TextLayerTypographySectionProps) {
  const fontSizeDisplay = Math.round(selectedLayer.fontSize * 10) / 10;
  const maxWidthDisplay = Math.round(selectedLayer.maxWidth || 0);
  const showAlign = !["certificate_no", "issue_date"].includes(selectedLayer.id);

  const handleFontSizeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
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
  };

  const handleColorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    applyLayerColorChange(selectedLayer, e.target.value, updateLayer);
  };

  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label className={labelClass}>{t("configure.fontSize")} (px)</Label>
          <Input
            type="number"
            step="0.5"
            value={fontSizeDisplay}
            onChange={handleFontSizeChange}
            className={inputClass}
          />
        </div>
        <div>
          <Label className={labelClass}>{t("configure.textColor")}</Label>
          <div className="flex items-center gap-1.5">
            <input
              type="color"
              value={selectedLayer.color || "#000000"}
              onChange={handleColorChange}
              className="h-9 w-10 shrink-0 cursor-pointer rounded-lg border border-line bg-paper p-0.5"
            />
            <Input
              type="text"
              value={selectedLayer.color || "#000000"}
              onChange={handleColorChange}
              className="h-9 min-w-0 flex-1 rounded-lg font-mono text-xs"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="min-w-0">
          <Label className={labelClass}>{t("configure.fontFamily")}</Label>
          <FontFamilySelect
            value={resolveRichTextStyleValue(
              selectedLayer,
              richTextSelection,
              "fontFamily",
              selectedLayer.fontFamily,
            )}
            onValueChange={(value) =>
              applyRichTextStyleChange(
                selectedLayer,
                richTextSelection,
                "fontFamily",
                value,
                updateLayer,
                setPreviewTexts,
              )
            }
            className={selectClass}
          />
        </div>
        <div className="min-w-0">
          <Label className={labelClass}>{t("configure.weight")}</Label>
          <FontWeightSelect
            value={resolveRichTextStyleValue(
              selectedLayer,
              richTextSelection,
              "fontWeight",
              selectedLayer.fontWeight || "normal",
            )}
            onValueChange={(value) =>
              applyRichTextStyleChange(
                selectedLayer,
                richTextSelection,
                "fontWeight",
                value,
                updateLayer,
                setPreviewTexts,
              )
            }
            className={selectClass}
          />
        </div>
      </div>

      <div className={showAlign ? "grid grid-cols-2 gap-2" : "grid grid-cols-1 gap-2"}>
        <div className="min-w-0">
          <Label className={labelClass}>{t("configure.fontStyle")}</Label>
          <FontStyleSelect
            value={resolveRichTextStyleValue(
              selectedLayer,
              richTextSelection,
              "fontStyle",
              selectedLayer.fontStyle || "normal",
            )}
            onValueChange={(value) =>
              applyRichTextStyleChange(
                selectedLayer,
                richTextSelection,
                "fontStyle",
                value,
                updateLayer,
                setPreviewTexts,
              )
            }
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

      <div>
        <Label className={labelClass}>{t("configure.textCase")}</Label>
        <TextTransformSelect
          value={resolveRichTextStyleValue(
            selectedLayer,
            richTextSelection,
            "textTransform",
            selectedLayer.textTransform || "none",
          )}
          options={[
            { value: "none", label: t("configure.case.none") },
            { value: "sentence", label: t("configure.case.sentence") },
            { value: "uppercase", label: t("configure.case.uppercase") },
            { value: "lowercase", label: t("configure.case.lowercase") },
            { value: "capitalize", label: t("configure.case.capitalize") },
          ]}
          placeholder={t("configure.textCase")}
          onValueChange={(value) =>
            applyRichTextStyleChange(
              selectedLayer,
              richTextSelection,
              "textTransform",
              value,
              updateLayer,
              setPreviewTexts,
            )
          }
          className={selectClass}
        />
      </div>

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
    </>
  );
}
