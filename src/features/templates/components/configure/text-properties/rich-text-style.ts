import {
  applyStyleToRange,
  getCommonStyleValue,
  hasMixedStyle,
  plainTextToRichText,
  richTextToPlainText,
  type TextSpan,
} from "@/types/rich-text";
import type { TextLayer } from "@/features/templates/hooks/useConfigurePage";

export type RichTextSelection = { start: number; end: number };
export type RichStyleProp = "fontFamily" | "fontWeight" | "fontStyle" | "textTransform";

const REQUIRED_PLAIN_IDS = new Set(["name", "certificate_no", "issue_date"]);

export function isRequiredPlainLayer(layerId: string): boolean {
  return REQUIRED_PLAIN_IDS.has(layerId);
}

/** Resolves the displayed style value for a layer or its active rich-text selection (`"mixed"` if spans differ). */
export function resolveRichTextStyleValue(
  layer: TextLayer,
  selection: RichTextSelection,
  prop: RichStyleProp,
  fallback: string,
): string {
  if (prop === "textTransform" && isRequiredPlainLayer(layer.id)) {
    return layer.textTransform || fallback;
  }
  const currentRichText = layer.richText || plainTextToRichText(layer.defaultText || "");
  const { start, end } = selection;
  if (start !== end) {
    const commonValue = getCommonStyleValue(currentRichText, start, end, prop);
    return commonValue === "mixed" ? "mixed" : String(commonValue || fallback);
  }
  if (layer.richText && layer.richText.length > 1 && hasMixedStyle(currentRichText, prop)) {
    return "mixed";
  }
  return fallback;
}

/** Applies a typography property change to either the entire layer or the active rich-text range. */
export function applyRichTextStyleChange(
  layer: TextLayer,
  selection: RichTextSelection,
  prop: RichStyleProp,
  value: string,
  updateLayer: (id: string, updates: Partial<TextLayer>) => void,
  setPreviewTexts: React.Dispatch<React.SetStateAction<Record<string, string>>>,
): void {
  if (prop === "textTransform" && isRequiredPlainLayer(layer.id)) {
    updateLayer(layer.id, { textTransform: value as TextSpan["textTransform"] });
    return;
  }

  const baseStyle: Partial<TextSpan> =
    prop === "fontStyle"
      ? { fontStyle: layer.fontStyle as TextSpan["fontStyle"], fontFamily: layer.fontFamily }
      : prop === "textTransform"
        ? {
            fontWeight: layer.fontWeight,
            fontFamily: layer.fontFamily,
            fontStyle: layer.fontStyle as TextSpan["fontStyle"],
            textTransform: layer.textTransform,
            color: layer.color,
          }
        : { fontWeight: layer.fontWeight, fontFamily: layer.fontFamily };

  const currentRichText = layer.richText || plainTextToRichText(layer.defaultText || "", baseStyle);
  const { start, end } = selection;
  const stylePatch = { [prop]: value } as Partial<TextSpan>;

  if (start === end) {
    const newRichText = currentRichText.map((span: TextSpan) => ({ ...span, ...stylePatch }));
    updateLayer(layer.id, {
      ...(stylePatch as Partial<TextLayer>),
      richText: newRichText,
    });
    return;
  }

  const newRichText = applyStyleToRange(currentRichText, start, end, stylePatch);
  const plainText = richTextToPlainText(newRichText);
  updateLayer(layer.id, {
    richText: newRichText,
    defaultText: plainText,
    hasInlineFormatting: true,
  });
  setPreviewTexts((prev) => ({ ...prev, [layer.id]: plainText }));
}

/** Updates a layer's color across both layer config and all rich-text spans. */
export function applyLayerColorChange(
  layer: TextLayer,
  newColor: string,
  updateLayer: (id: string, updates: Partial<TextLayer>) => void,
): void {
  const currentRichText =
    layer.richText ||
    plainTextToRichText(layer.defaultText || "", {
      fontWeight: layer.fontWeight,
      fontFamily: layer.fontFamily,
      color: layer.color,
    });
  const newRichText = currentRichText.map((span: TextSpan) => ({
    ...span,
    color: newColor,
  }));
  updateLayer(layer.id, { color: newColor, richText: newRichText });
}
