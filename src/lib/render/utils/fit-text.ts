/**
 * Shared single-line auto-fit text sizing and ellipsis truncation utility.
 * Used across preview, editor canvas, final PNG, and vector PDF rendering so every output agrees.
 * Pure: accepts a `measureWidth` callback backed by the real rendered font (e.g. canvas.measureText).
 */

/** Minimum font size in 1500px-reference template pixels before truncating with ellipsis. */
export const MIN_FIT_FONT_SIZE = 12;

/** Step size (in px) for gradually reducing font size until the text fits on one line. */
export const FIT_FONT_SIZE_STEP = 0.5;

/** Ellipsis appended when text still exceeds `maxWidth` at `minFontSize`. */
export const FIT_ELLIPSIS = "…";

const NAME_LAYER_IDS = new Set(["name", "nama", "nama_peserta"]);
const NAME_VARIABLE_PATTERN = /\{(name|nama|nama_kapital)\}/i;

/**
 * True when a text layer represents the recipient's name — either by its layer id
 * (`name`, `nama`, `nama_peserta`) or because its template text references `{name}`, `{nama}`,
 * or `{nama_kapital}` (including on score/back pages).
 */
export function isRecipientNameLayer(layer: {
  id: string;
  defaultText?: string;
  richText?: Array<{ text: string }>;
}): boolean {
  const normalizedId = layer.id.trim().toLowerCase();
  if (NAME_LAYER_IDS.has(normalizedId)) return true;
  if (layer.defaultText && NAME_VARIABLE_PATTERN.test(layer.defaultText)) return true;
  if (layer.richText?.some((span) => NAME_VARIABLE_PATTERN.test(span.text))) return true;
  return false;
}

/** Formats a CSS/Canvas 2D font string for consistent width measurement. */
export function buildCanvasFont(
  fontStyle: string,
  fontWeight: string,
  fontSizePx: number,
  fontFamily: string,
): string {
  return `${fontStyle} ${fontWeight} ${fontSizePx}px ${fontFamily}`;
}

/** Measures the exact single-line width of `text` using the active canvas font and letter spacing. */
export function measureTextWithSpacing(
  ctx: Pick<CanvasRenderingContext2D, "font" | "measureText">,
  text: string,
  font: string,
  letterSpacing: number = 0,
): number {
  if (!text) return 0;
  ctx.font = font;
  const baseWidth = ctx.measureText(text).width;
  if (!letterSpacing || text.length <= 1) return baseWidth;
  return baseWidth + (text.length - 1) * letterSpacing;
}

export interface FitSingleLineParams {
  text: string;
  maxWidth: number;
  initialFontSize: number;
  /** Minimum font size in the same pixel units as `initialFontSize`. */
  minFontSize: number;
  /** Font size decrement step in the same pixel units (defaults to `FIT_FONT_SIZE_STEP`). */
  step?: number;
  /** Returns the rendered width of `candidate` at `fontSize` using the real font. */
  measureWidth: (candidate: string, fontSize: number) => number;
}

export interface FitSingleLineResult {
  text: string;
  fontSize: number;
  /** True when the font size had to be lowered below `initialFontSize`. */
  shrunk: boolean;
  /** True when the text still overflowed at `minFontSize` and was truncated with an ellipsis. */
  truncated: boolean;
}

/**
 * Fits `text` onto a single line within `maxWidth` without modifying normal-length strings.
 * Reduces font size in `step` increments down to `minFontSize`; if still too wide, truncates
 * cleanly with `FIT_ELLIPSIS`.
 */
export function fitSingleLineText({
  text,
  maxWidth,
  initialFontSize,
  minFontSize,
  step = FIT_FONT_SIZE_STEP,
  measureWidth,
}: FitSingleLineParams): FitSingleLineResult {
  if (!text || maxWidth <= 0 || initialFontSize <= 0) {
    return { text, fontSize: initialFontSize, shrunk: false, truncated: false };
  }

  // Normal text that fits at the template's configured font size stays untouched.
  if (measureWidth(text, initialFontSize) <= maxWidth) {
    return { text, fontSize: initialFontSize, shrunk: false, truncated: false };
  }

  // Never enlarge above the template's configured size if it is already smaller than minFontSize.
  const floor = Math.min(initialFontSize, Math.max(1, minFontSize));
  const safeStep = step > 0 ? step : FIT_FONT_SIZE_STEP;

  // Check whether the text fits at the minimum allowed font size.
  if (measureWidth(text, floor) <= maxWidth) {
    // Build discrete step candidates between `initialFontSize` and `floor` and binary-search
    // for the largest font size that fits within `maxWidth`.
    const totalSteps = Math.max(1, Math.ceil((initialFontSize - floor) / safeStep));
    let low = 1;
    let high = totalSteps;
    let bestSize = floor;

    while (low <= high) {
      const mid = (low + high) >> 1;
      const candidate = Math.max(floor, initialFontSize - mid * safeStep);
      if (measureWidth(text, candidate) <= maxWidth) {
        bestSize = candidate;
        high = mid - 1;
      } else {
        low = mid + 1;
      }
    }

    return {
      text,
      fontSize: bestSize,
      shrunk: bestSize < initialFontSize,
      truncated: false,
    };
  }

  // Still wider than `maxWidth` at `floor`: truncate cleanly with an ellipsis.
  const chars = Array.from(text);
  let low = 0;
  let high = chars.length;
  let bestText = FIT_ELLIPSIS;

  while (low <= high) {
    const mid = (low + high) >> 1;
    const prefix = chars.slice(0, mid).join("").trimEnd();
    const candidate = `${prefix}${FIT_ELLIPSIS}`;
    if (measureWidth(candidate, floor) <= maxWidth) {
      bestText = candidate;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return {
    text: bestText,
    fontSize: floor,
    shrunk: floor < initialFontSize,
    truncated: true,
  };
}

let cachedMeasureContext: CanvasRenderingContext2D | null = null;

/** Browser-only shared offscreen 2D canvas context for exact font-width measurement. */
export function getMeasureContext(): CanvasRenderingContext2D | null {
  if (typeof document === "undefined") return null;
  if (!cachedMeasureContext) {
    cachedMeasureContext = document.createElement("canvas").getContext("2d");
  }
  return cachedMeasureContext;
}

export interface FitLayerInput {
  text: string;
  maxWidth: number;
  fontSize: number;
  fontFamily?: string;
  fontWeight?: string;
  fontStyle?: string;
  letterSpacing?: number;
  /** Scale multiplier when `fontSize`/`maxWidth` are in canvas pixels rather than 1500px ref units. */
  scaleFactor?: number;
  ctx?: Pick<CanvasRenderingContext2D, "font" | "measureText"> | null;
}

/**
 * Convenience wrapper around `fitSingleLineText` that normalizes CSS font style and measures with
 * the real canvas font context (`ctx` or browser offscreen canvas).
 */
export function fitLayerSingleLine({
  text,
  maxWidth,
  fontSize,
  fontFamily = "Arial",
  fontWeight = "normal",
  fontStyle = "normal",
  letterSpacing = 0,
  scaleFactor = 1,
  ctx = getMeasureContext(),
}: FitLayerInput): FitSingleLineResult {
  if (!ctx || !text || maxWidth <= 0 || fontSize <= 0) {
    return { text, fontSize, shrunk: false, truncated: false };
  }
  const normalizedStyle =
    fontStyle === "underline" || fontStyle === "line-through" || fontStyle === "overline"
      ? "normal"
      : fontStyle;
  return fitSingleLineText({
    text,
    maxWidth,
    initialFontSize: fontSize,
    minFontSize: MIN_FIT_FONT_SIZE * scaleFactor,
    step: FIT_FONT_SIZE_STEP * scaleFactor,
    measureWidth: (candidate, size) =>
      measureTextWithSpacing(
        ctx,
        candidate,
        buildCanvasFont(normalizedStyle, fontWeight, size, fontFamily),
        letterSpacing,
      ),
  });
}
