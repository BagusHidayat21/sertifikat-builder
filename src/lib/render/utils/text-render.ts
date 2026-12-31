import type { RichText } from "@/types/rich-text";

/** Where a block of text actually landed on the canvas, in canvas pixels. */
export interface TextBlockBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Left edge of a block of `width` that is anchored at `anchorX` with the given alignment. */
function blockLeft(anchorX: number, width: number, align: "left" | "center" | "right" | "justify") {
  if (align === "center") return anchorX - width / 2;
  if (align === "right") return anchorX - width;
  return anchorX;
}

function measureTextWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  letterSpacing: number,
): number {
  const base = ctx.measureText(text).width;
  return letterSpacing && text.length > 1 ? base + (text.length - 1) * letterSpacing : base;
}

/**
 * Legacy vertical micro-adjustment shared by plain and rich text renderers.
 * Always receives the already-scaled `scaledFontSize`, un-scales it for range checks, then
 * re-applies `scaleFactor` once so rich text never double-scales by `scaleFactor^2`.
 */
export function computeLegacyMicroYAdjustment(
  layerId: string | undefined,
  scaledFontSize: number,
  scaleFactor: number,
  legacyAdjustments: boolean,
  isUbigTemplate: boolean = false,
): number {
  if (!legacyAdjustments) return 0;
  const isScoreLayer =
    Boolean(layerId) &&
    (layerId === "nilai" ||
      layerId === "prestasi" ||
      layerId === "Nilai / Prestasi" ||
      layerId!.toLowerCase().includes("nilai") ||
      layerId!.toLowerCase().includes("prestasi"));

  const safeScale = scaleFactor || 1;
  const unscaledFontSize = scaledFontSize / safeScale;
  if (isScoreLayer) return unscaledFontSize * 0.087 * safeScale;
  if (isUbigTemplate && unscaledFontSize >= 16 && unscaledFontSize <= 20) {
    return unscaledFontSize * 0.1 * safeScale;
  }
  if (!isUbigTemplate && (layerId === "certificate_no" || layerId === "issue_date")) {
    return unscaledFontSize * 0.1 * safeScale;
  }
  if (!isUbigTemplate && unscaledFontSize >= 16 && unscaledFontSize <= 20) {
    return unscaledFontSize * 0.4 * safeScale;
  }
  return 0;
}

export function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  fontSize: number,
  lineHeight: number,
  textAlign: "left" | "center" | "right" | "justify",
  layerId?: string, // Optional layer ID for debugging
  textDecoration?: "underline" | "line-through" | "overline", // Optional text decoration
  isUbigTemplate: boolean = false,
  letterSpacing: number = 0,
  scaleFactor: number = 1,
  /** false: no built-in vertical nudges; the layout carries explicit `nudge` values instead. */
  legacyAdjustments: boolean = true,
  /** Keep text strictly on a single line (used after `fitSingleLineText`). */
  singleLine: boolean = false,
): TextBlockBox {
  const isNameLayer = layerId === "name";

  const words = text.split(" ");
  const lines: string[] = [];
  let currentLine = "";

  // Set canvas text baseline and temporarily set to left for measuring
  ctx.textAlign = "left"; // Always measure with left alignment for consistent width calculation
  ctx.textBaseline = "top";

  if (singleLine) {
    if (text) lines.push(text);
  } else if (isNameLayer && maxWidth > 0) {
    // If text is longer than maxWidth, keep as single line (no wrapping).
    if (measureTextWidth(ctx, text, letterSpacing) > maxWidth) {
      lines.push(text);
    } else {
      for (const word of words) {
        const testLine = currentLine ? `${currentLine} ${word}` : word;
        if (measureTextWidth(ctx, testLine, letterSpacing) > maxWidth && currentLine) {
          lines.push(currentLine);
          currentLine = word;
        } else {
          currentLine = testLine;
        }
      }
      if (currentLine) lines.push(currentLine);
    }
  } else {
    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      if (measureTextWidth(ctx, testLine, letterSpacing) > maxWidth && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) lines.push(currentLine);
  }

  // Calculate total text block height matching CSS line-height behavior
  const lineHeightPx = fontSize * lineHeight;
  const totalTextHeight = lines.length * lineHeightPx;

  const startY = y - totalTextHeight / 2;
  const microYAdjustment = computeLegacyMicroYAdjustment(
    layerId,
    fontSize,
    scaleFactor,
    legacyAdjustments,
    isUbigTemplate,
  );

  ctx.textAlign = textAlign === "justify" ? "left" : textAlign;
  const drawX = x;

  let adjustedDrawX = drawX;
  if (isNameLayer && maxWidth > 0 && lines.length === 1) {
    const lineWidthSingle = ctx.measureText(lines[0]).width;
    if (lineWidthSingle > maxWidth) {
      const overflow = lineWidthSingle - maxWidth;
      if (textAlign === "right") {
        adjustedDrawX = drawX - overflow;
      } else if (textAlign === "center") {
        adjustedDrawX = drawX - overflow / 2;
      } else {
        adjustedDrawX = drawX - overflow;
      }
    }
  }

  // Measured before drawing; measureText does not change what gets painted.
  let widestLine = 0;
  for (const line of lines) {
    const w = ctx.measureText(line).width + Math.max(0, line.length - 1) * letterSpacing;
    if (w > widestLine) widestLine = w;
  }
  const box: TextBlockBox = {
    x: blockLeft(adjustedDrawX, widestLine, textAlign),
    y: startY + microYAdjustment,
    width: widestLine,
    height: totalTextHeight,
  };

  lines.forEach((line, index) => {
    const lineY = startY + index * lineHeightPx + microYAdjustment;
    if (!letterSpacing) {
      ctx.fillText(line, adjustedDrawX, lineY);
    } else {
      // Apply manual letter spacing character by character from the true left edge.
      const prevAlign = ctx.textAlign;
      const lineWidthLocal = measureTextWidth(ctx, line, letterSpacing);
      let currentX = blockLeft(adjustedDrawX, lineWidthLocal, textAlign);
      ctx.textAlign = "left";
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        ctx.fillText(char, currentX, lineY);
        const charWidth = ctx.measureText(char).width;
        currentX += charWidth + letterSpacing;
      }
      ctx.textAlign = prevAlign;
    }

    if (textDecoration) {
      const lineWidthLocal = measureTextWidth(ctx, line, letterSpacing);
      const lineThickness = Math.max(1, fontSize / 16);

      let decorationX = adjustedDrawX;
      if (ctx.textAlign === "center") {
        decorationX = adjustedDrawX - lineWidthLocal / 2;
      } else if (ctx.textAlign === "right") {
        decorationX = adjustedDrawX - lineWidthLocal;
      }

      if (textDecoration === "underline") {
        const underlineY = lineY + fontSize;
        ctx.fillRect(decorationX, underlineY, lineWidthLocal, lineThickness);
      } else if (textDecoration === "line-through") {
        const strikeY = lineY + fontSize / 2;
        ctx.fillRect(decorationX, strikeY, lineWidthLocal, lineThickness);
      } else if (textDecoration === "overline") {
        const overlineY = lineY - lineThickness;
        ctx.fillRect(decorationX, overlineY, lineWidthLocal, lineThickness);
      }
    }
  });

  return box;
}

/**
 * Draw rich text with inline formatting.
 * Supports different font weights and families within the same text layer.
 *
 * @param ctx Canvas rendering context
 * @param richText Rich text to draw
 * @param x X-coordinate of the text
 * @param y Y-coordinate of the text
 * @param maxWidth Maximum width of the text
 * @param baseFontSize Base font size
 * @param lineHeight Line height
 * @param textAlign Text alignment
 * @param scaleFactor Scale factor for font sizes
 * @param layerId Optional layer ID for Y-adjustment
 * @param _textDecoration Optional text decoration (not yet implemented for rich text)
 * @param isUbigTemplate Whether the template is UBIG
 * @param letterSpacing Letter spacing (optional, default: 0)
 * @param layerFontStyle Layer's fontStyle to inherit when span doesn't have its own
 * @param layerFontWeight Layer's fontWeight to inherit when span doesn't have its own
 */
interface SpanFonts {
  baseFontSize: number;
  scaleFactor: number;
  layerFontStyle: string;
  layerFontWeight: string;
  letterSpacing: number;
}

/** Width of a run of spans, each in its own font (sizes scaled like when drawn). */
function spansWidth(ctx: CanvasRenderingContext2D, spans: RichText, fonts: SpanFonts): number {
  let width = 0;
  for (const span of spans) {
    // CRITICAL: Scale span fontSize if provided, otherwise use base (already scaled)
    const size = span.fontSize ? Math.round(span.fontSize * fonts.scaleFactor) : fonts.baseFontSize;
    const style = span.fontStyle || fonts.layerFontStyle || "normal";
    const weight = span.fontWeight || fonts.layerFontWeight || "normal";
    ctx.font = `${style} ${weight} ${size}px ${span.fontFamily || "Arial"}`;
    width += ctx.measureText(span.text).width;
    if (fonts.letterSpacing) width += Math.max(0, span.text.length - 1) * fonts.letterSpacing;
  }
  return width;
}

export function drawRichText(
  ctx: CanvasRenderingContext2D,
  richText: RichText,
  x: number,
  y: number,
  maxWidth: number,
  baseFontSize: number,
  lineHeight: number,
  textAlign: "left" | "center" | "right" | "justify",
  scaleFactor: number = 1,
  layerId?: string, // Optional layer ID for Y-adjustment
  _textDecoration?: "underline" | "line-through" | "overline", // Optional text decoration (not yet implemented for rich text)
  _isUbigTemplate: boolean = false, // Currently unused, keeping for future UBIG-specific adjustments
  letterSpacing: number = 0,
  layerFontStyle: string = "normal",
  layerFontWeight: string = "normal",
  /** false: no built-in vertical nudges; the layout carries explicit `nudge` values instead. */
  legacyAdjustments: boolean = true,
): TextBlockBox {
  void _isUbigTemplate;
  const lineHeightPx = baseFontSize * lineHeight;

  // Convert rich text to plain text for wrapping calculation
  const plainText = richText.map((span) => span.text).join("");

  // Wrap by words; widths come from the spans (see rangeWidth below)
  ctx.textAlign = "left";
  ctx.textBaseline = "top";

  // Split into words for wrapping
  const words = plainText.split(" ");
  const lines: Array<{ text: string; spans: RichText }> = [];
  let currentLine = "";
  let currentOffset = 0;

  // Each span is measured in its own font: a bold run is wider than the layer's base font.
  const fonts = { baseFontSize, scaleFactor, layerFontStyle, layerFontWeight, letterSpacing };
  const rangeWidth = (start: number, end: number) =>
    spansWidth(ctx, extractSpansForRange(richText, start, end), fonts);

  // Build lines with their corresponding spans
  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;

    if (rangeWidth(currentOffset, currentOffset + testLine.length) > maxWidth && currentLine) {
      // Line is full, push it
      const lineLength = currentLine.length;
      const spansForLine = extractSpansForRange(
        richText,
        currentOffset,
        currentOffset + lineLength,
      );
      lines.push({ text: currentLine, spans: spansForLine });
      currentOffset += lineLength + 1; // +1 for space
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }

  // Push remaining text as the last line (if any)
  if (currentLine) {
    const spansForLine = extractSpansForRange(
      richText,
      currentOffset,
      currentOffset + currentLine.length,
    );
    lines.push({ text: currentLine, spans: spansForLine });
  }

  // Calculate vertical centering (same as drawWrappedText)
  const totalTextHeight = lines.length * lineHeightPx;
  const startY = y - totalTextHeight / 2;
  const microYAdjustment = computeLegacyMicroYAdjustment(
    layerId,
    baseFontSize,
    scaleFactor,
    legacyAdjustments,
    false,
  );

  // Widest line seen while drawing, for the returned box.
  let widestLine = 0;

  // Draw each line with its spans
  lines.forEach((line, lineIndex) => {
    const lineY = startY + lineIndex * lineHeightPx + microYAdjustment;
    let currentX = x;
    // ... (rest of the code remains the same)

    // Calculate line width for alignment
    const lineWidth = spansWidth(ctx, line.spans, fonts);

    if (lineWidth > widestLine) widestLine = lineWidth;

    // Adjust starting X based on alignment
    if (textAlign === "center") {
      currentX = x - lineWidth / 2;
    } else if (textAlign === "right") {
      currentX = x - lineWidth;
    }

    // Draw each span
    line.spans.forEach((span) => {
      // CRITICAL: fontWeight inheritance works correctly, but fontStyle should not inherit
      // This ensures only selected/formatted text gets italic styling, not the entire layer
      const spanFontWeight = span.fontWeight || layerFontWeight || "normal";
      const spanFontStyle = span.fontStyle || "normal"; // Don't inherit fontStyle from layer
      // CRITICAL: Scale span fontSize if provided, otherwise use base (already scaled)
      const spanFontSize = span.fontSize ? Math.round(span.fontSize * scaleFactor) : baseFontSize;
      const spanFontFamily = span.fontFamily || "Arial";
      const spanColor = span.color || ctx.fillStyle;

      ctx.font = `${spanFontStyle} ${spanFontWeight} ${spanFontSize}px ${spanFontFamily}`;
      ctx.fillStyle = spanColor;

      if (!letterSpacing) {
        ctx.fillText(span.text, currentX, lineY);
        currentX += ctx.measureText(span.text).width;
      } else {
        for (let i = 0; i < span.text.length; i++) {
          const ch = span.text[i];
          ctx.fillText(ch, currentX, lineY);
          currentX += ctx.measureText(ch).width + letterSpacing;
        }
      }
    });
  });

  return {
    x: blockLeft(x, widestLine, textAlign),
    y: startY + microYAdjustment,
    width: widestLine,
    height: totalTextHeight,
  };
}

/**
 * Extract spans for a specific text range
 */
export function extractSpansForRange(richText: RichText, start: number, end: number): RichText {
  const result: RichText = [];
  let currentOffset = 0;

  for (const span of richText) {
    const spanStart = currentOffset;
    const spanEnd = currentOffset + span.text.length;

    if (spanEnd <= start || spanStart >= end) {
      currentOffset = spanEnd;
      continue;
    }

    const overlapStart = Math.max(spanStart, start);
    const overlapEnd = Math.min(spanEnd, end);

    result.push({
      ...span,
      text: span.text.slice(overlapStart - spanStart, overlapEnd - spanStart),
    });

    currentOffset = spanEnd;
  }

  return result;
}
