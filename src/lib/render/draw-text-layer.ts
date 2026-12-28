import { STANDARD_CANVAS_HEIGHT, STANDARD_CANVAS_WIDTH } from "@/lib/constants/canvas";
import type { LayerBox, RenderTextLayer } from "./certificate-render-types";
import {
  buildCanvasFont,
  FIT_FONT_SIZE_STEP,
  fitSingleLineText,
  isRecipientNameLayer,
  measureTextWithSpacing,
  MIN_FIT_FONT_SIZE,
} from "./utils/fit-text";
import { drawRichText, drawWrappedText, type TextBlockBox } from "./utils/text-render";

interface DrawTextLayerContext {
  ctx: CanvasRenderingContext2D;
  source: RenderTextLayer;
  finalWidth: number;
  finalHeight: number;
  scaleFactor: number;
  isUbigTemplate: boolean;
  legacy: boolean;
  ink?: string;
}

/**
 * Draws a single text layer (plain, fitted single-line, or rich text) onto `ctx`
 * and returns its measured bounding box, or `null` if the layer text is empty.
 */
export function drawTextLayer({
  ctx,
  source,
  finalWidth,
  finalHeight,
  scaleFactor,
  isUbigTemplate,
  legacy,
  ink,
}: DrawTextLayerContext): LayerBox | null {
  // Single-ink printing: the layer and its inline runs take the ink, unless it keeps its colour.
  const layer: RenderTextLayer =
    ink && !source.keepColor
      ? {
          ...source,
          color: ink,
          richText: source.richText?.map((span) => ({ ...span, color: undefined })),
        }
      : source;

  if (!layer.text) {
    return null;
  }

  // Always use percentage-based positioning for resolution independence
  // (fall back to absolute x/y when percent coordinates are absent).
  const xPercent =
    layer.xPercent !== undefined && layer.xPercent !== null
      ? layer.xPercent
      : (layer.x || 0) / STANDARD_CANVAS_WIDTH;
  const yPercent =
    layer.yPercent !== undefined && layer.yPercent !== null
      ? layer.yPercent
      : (layer.y || 0) / STANDARD_CANVAS_HEIGHT;

  let x = Math.round(xPercent * finalWidth);
  let y = Math.round(yPercent * finalHeight);

  // UBIG-only: global vertical micro-adjustment for all text layers
  if (isUbigTemplate) {
    y += 8;
  }

  // UBIG-specific fine-tuning for the `date_new` layer with font size ~19px.
  if (isUbigTemplate && layer.id === "date_new") {
    x += 4.7;
    y -= 2;
  }

  // Explicit per-layer offset (layouts that no longer rely on the built-in nudges)
  if (layer.nudge) {
    x += layer.nudge.x * scaleFactor;
    y += layer.nudge.y * scaleFactor;
  }

  const baseMaxWidth = layer.maxWidth || 300;
  const scaledMaxWidth = Math.round(baseMaxWidth * scaleFactor);

  const isCertificateLayer = layer.id === "certificate_no" || layer.id === "issue_date";
  const align = isCertificateLayer ? "left" : layer.textAlign || "center";

  const fontWeight = layer.fontWeight || "normal";
  const baseFontSize = Math.max(1, layer.fontSize || 16);
  const scaledFontSizeBase = baseFontSize * scaleFactor;

  // Legacy layouts were tuned with whole-pixel sizes; newer ones keep the exact size.
  let scaledFontSize = legacy ? Math.round(scaledFontSizeBase) : scaledFontSizeBase;

  if (isUbigTemplate && layer.id === "date_new") {
    scaledFontSize = scaledFontSizeBase + 0.5;
  }
  const fontFamily = layer.fontFamily || "Arial";

  const style = layer.fontStyle || "normal";
  const isDecoration = style === "underline" || style === "line-through" || style === "overline";
  const fontStyle = isDecoration ? "normal" : style;

  const scaledLetterSpacing = (layer.letterSpacing || 0) * scaleFactor;
  const shouldFitSingleLine =
    Boolean(layer.shrinkToFit ?? isRecipientNameLayer({ id: layer.id })) &&
    !(layer.richText && layer.hasInlineFormatting) &&
    scaledMaxWidth > 0;

  let renderText = layer.text;
  let truncated = false;
  ctx.font = buildCanvasFont(fontStyle, fontWeight, scaledFontSize, fontFamily);

  if (shouldFitSingleLine) {
    const fitted = fitSingleLineText({
      text: layer.text,
      maxWidth: scaledMaxWidth,
      initialFontSize: scaledFontSize,
      minFontSize: MIN_FIT_FONT_SIZE * scaleFactor,
      step: FIT_FONT_SIZE_STEP * scaleFactor,
      measureWidth: (candidate, size) =>
        measureTextWithSpacing(
          ctx,
          candidate,
          buildCanvasFont(fontStyle, fontWeight, size, fontFamily),
          scaledLetterSpacing,
        ),
    });
    scaledFontSize = fitted.fontSize;
    renderText = fitted.text;
    truncated = fitted.truncated;
    ctx.font = buildCanvasFont(fontStyle, fontWeight, scaledFontSize, fontFamily);
  }

  ctx.fillStyle = layer.color || "#000000";
  ctx.textBaseline = "top";

  let textBox: TextBlockBox;
  if (layer.richText && layer.hasInlineFormatting) {
    textBox = drawRichText(
      ctx,
      layer.richText,
      x,
      y,
      scaledMaxWidth,
      scaledFontSize,
      layer.lineHeight || 1.2,
      align,
      scaleFactor,
      layer.id,
      isDecoration ? style : undefined,
      isUbigTemplate,
      scaledLetterSpacing,
      layer.fontStyle || "normal",
      fontWeight,
      legacy,
    );
  } else {
    textBox = drawWrappedText(
      ctx,
      renderText,
      x,
      y,
      scaledMaxWidth,
      scaledFontSize,
      layer.lineHeight || 1.2,
      align,
      layer.id,
      isDecoration ? style : undefined,
      isUbigTemplate,
      scaledLetterSpacing,
      scaleFactor,
      legacy,
      shouldFitSingleLine,
    );
  }

  return {
    id: layer.id,
    kind: "text",
    ...textBox,
    overflow: textBox.width > scaledMaxWidth + 1,
    truncated,
  };
}
