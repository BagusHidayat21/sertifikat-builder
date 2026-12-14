/**
 * Rich Text Types and Helper Functions
 * Supports inline formatting like Word/Google Docs
 */

export type TextTransform = "none" | "sentence" | "uppercase" | "lowercase" | "capitalize";

export interface TextSpan {
  text: string;
  fontWeight?: string;
  fontFamily?: string;
  fontSize?: number;
  color?: string;
  textAlign?: "left" | "center" | "right" | "justify";
  // Extended styling properties
  fontStyle?: "normal" | "italic" | "oblique" | "underline" | "line-through";
  textTransform?: TextTransform;
  textShadow?: string;
}

export type RichText = TextSpan[];

/**
 * Apply style to a range of text in rich text array
 */
export function applyStyleToRange(
  richText: RichText,
  startOffset: number,
  endOffset: number,
  style: Partial<Omit<TextSpan, "text">>,
): RichText {
  if (startOffset === endOffset) return richText;

  const newRichText: RichText = [];
  let currentOffset = 0;

  for (const span of richText) {
    const spanStart = currentOffset;
    const spanEnd = currentOffset + span.text.length;

    // Span is completely before selection
    if (spanEnd <= startOffset) {
      newRichText.push(span);
      currentOffset = spanEnd;
      continue;
    }

    // Span is completely after selection
    if (spanStart >= endOffset) {
      newRichText.push(span);
      currentOffset = spanEnd;
      continue;
    }

    // Span overlaps with selection
    const overlapStart = Math.max(spanStart, startOffset);
    const overlapEnd = Math.min(spanEnd, endOffset);

    // CRITICAL: Extract inline formatting only (fontWeight, fontFamily, color, fontStyle, textAlign, textTransform)
    // DO NOT copy fontSize - it should inherit from layer, not be stored in spans
    const inlineFormatting = {
      fontWeight: span.fontWeight,
      fontFamily: span.fontFamily,
      color: span.color,
      textAlign: span.textAlign,
      fontStyle: span.fontStyle,
      textTransform: span.textTransform,
      // fontSize explicitly excluded - inherit from layer
    };

    // Before overlap
    if (overlapStart > spanStart) {
      newRichText.push({
        ...inlineFormatting,
        text: span.text.slice(0, overlapStart - spanStart),
      });
    }

    // Overlap (apply style)
    newRichText.push({
      ...inlineFormatting,
      ...style,
      text: span.text.slice(overlapStart - spanStart, overlapEnd - spanStart),
    });

    // After overlap
    if (overlapEnd < spanEnd) {
      newRichText.push({
        ...inlineFormatting,
        text: span.text.slice(overlapEnd - spanStart),
      });
    }

    currentOffset = spanEnd;
  }

  return mergeAdjacentSpans(newRichText);
}

/**
 * Merge adjacent spans with identical styles
 */
export function mergeAdjacentSpans(richText: RichText): RichText {
  const nonEmpty = richText.filter((span) => span.text.length > 0);
  if (nonEmpty.length === 0) {
    return richText.length > 0 ? [{ ...richText[0], text: "" }] : [];
  }

  const merged: RichText = [{ ...nonEmpty[0] }];

  for (let i = 1; i < nonEmpty.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = nonEmpty[i];

    // Check if styles are identical
    const stylesMatch =
      prev.fontWeight === curr.fontWeight &&
      prev.fontFamily === curr.fontFamily &&
      prev.fontSize === curr.fontSize &&
      prev.color === curr.color &&
      prev.textAlign === curr.textAlign &&
      prev.fontStyle === curr.fontStyle &&
      prev.textTransform === curr.textTransform;

    if (stylesMatch) {
      prev.text += curr.text;
    } else {
      merged.push({ ...curr });
    }
  }

  return merged;
}

/**
 * Get common style value for a range
 * Returns undefined if values are mixed
 */
export function getCommonStyleValue<K extends keyof Omit<TextSpan, "text">>(
  richText: RichText,
  startOffset: number,
  endOffset: number,
  styleKey: K,
): TextSpan[K] | "mixed" | undefined {
  if (startOffset === endOffset) return undefined;

  let commonValue: TextSpan[K] | undefined;
  let currentOffset = 0;
  let hasValue = false;

  for (const span of richText) {
    const spanStart = currentOffset;
    const spanEnd = currentOffset + span.text.length;

    // Skip spans outside selection
    if (spanEnd <= startOffset || spanStart >= endOffset) {
      currentOffset = spanEnd;
      continue;
    }

    const value = span[styleKey];

    if (!hasValue) {
      commonValue = value;
      hasValue = true;
    } else if (commonValue !== value) {
      return "mixed";
    }

    currentOffset = spanEnd;
  }

  return commonValue;
}

/**
 * Convert RichText to plain text
 */
export function richTextToPlainText(richText: RichText): string {
  return richText.map((span) => span.text).join("");
}

/**
 * Convert plain text to RichText with base style
 */
export function plainTextToRichText(
  text: string,
  baseStyle?: Partial<Omit<TextSpan, "text">>,
): RichText {
  return [{ text, ...baseStyle }];
}

/**
 * Check if entire richText has mixed values for a style property
 * Used for dropdown display when no text is selected
 */
export function hasMixedStyle<K extends keyof Omit<TextSpan, "text">>(
  richText: RichText,
  styleKey: K,
): boolean {
  if (richText.length <= 1) return false;

  // Get all unique values for this style key (excluding undefined)
  const values = new Set(richText.map((span) => span[styleKey]).filter((val) => val !== undefined));

  // Mixed if there are 2 or more different values
  return values.size > 1;
}

/**
 * Get selection offsets from DOM selection
 */
export function getSelectionOffsets(element: HTMLElement): { start: number; end: number } | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return null;

  const range = selection.getRangeAt(0);

  // Check if selection is within the element
  if (!element.contains(range.commonAncestorContainer)) return null;

  // Create a range from start of element to start of selection
  const preRange = document.createRange();
  preRange.selectNodeContents(element);
  preRange.setEnd(range.startContainer, range.startOffset);
  const start = preRange.toString().length;

  // End offset is start + selected text length
  const end = start + range.toString().length;

  return { start, end };
}

type InlineSpanStyle = Pick<
  TextSpan,
  "fontWeight" | "fontFamily" | "color" | "textAlign" | "fontStyle" | "textTransform"
>;

function extractInlineStyle(span?: Partial<Omit<TextSpan, "text">>): InlineSpanStyle {
  if (!span) return {};
  const style: InlineSpanStyle = {};
  if (span.fontWeight !== undefined) style.fontWeight = span.fontWeight;
  if (span.fontFamily !== undefined) style.fontFamily = span.fontFamily;
  if (span.color !== undefined) style.color = span.color;
  if (span.textAlign !== undefined) style.textAlign = span.textAlign;
  if (span.fontStyle !== undefined) style.fontStyle = span.fontStyle;
  if (span.textTransform !== undefined) style.textTransform = span.textTransform;
  return style;
}

function getStyleAtOffset(
  richText: RichText,
  offset: number,
  fallback?: Partial<Omit<TextSpan, "text">>,
): InlineSpanStyle {
  let cursor = 0;
  for (const span of richText) {
    const next = cursor + span.text.length;
    if (offset >= cursor && offset < next) {
      return extractInlineStyle(span);
    }
    cursor = next;
  }
  if (richText.length > 0) {
    return extractInlineStyle(richText[richText.length - 1]);
  }
  return extractInlineStyle(fallback);
}

/**
 * Replaces characters in `[start, end)` with `insertText` while preserving the inline styles of
 * all untouched spans. Inserted text inherits the style of the replaced range (or preceding char).
 */
export function spliceRichText(
  richText: RichText,
  start: number,
  end: number,
  insertText: string,
  fallbackStyle?: Partial<Omit<TextSpan, "text">>,
): RichText {
  const totalLen = richTextToPlainText(richText).length;
  const clampedStart = Math.max(0, Math.min(start, totalLen));
  const clampedEnd = Math.max(clampedStart, Math.min(end, totalLen));

  const insertStyle =
    clampedEnd > clampedStart
      ? getStyleAtOffset(richText, clampedStart, fallbackStyle)
      : clampedStart > 0
        ? getStyleAtOffset(richText, clampedStart - 1, fallbackStyle)
        : totalLen > 0
          ? getStyleAtOffset(richText, 0, fallbackStyle)
          : extractInlineStyle(fallbackStyle);

  const result: RichText = [];
  let cursor = 0;
  let inserted = false;

  for (const span of richText) {
    const spanStart = cursor;
    const spanEnd = cursor + span.text.length;
    const style = extractInlineStyle(span);

    if (spanEnd <= clampedStart) {
      result.push({ ...style, text: span.text });
    } else if (spanStart >= clampedEnd) {
      if (!inserted && insertText.length > 0) {
        result.push({ ...insertStyle, text: insertText });
        inserted = true;
      }
      result.push({ ...style, text: span.text });
    } else {
      if (clampedStart > spanStart) {
        result.push({ ...style, text: span.text.slice(0, clampedStart - spanStart) });
      }
      if (!inserted && insertText.length > 0) {
        result.push({ ...insertStyle, text: insertText });
        inserted = true;
      }
      if (clampedEnd < spanEnd) {
        result.push({ ...style, text: span.text.slice(clampedEnd - spanStart) });
      }
    }

    cursor = spanEnd;
  }

  if (!inserted && insertText.length > 0) {
    result.push({ ...insertStyle, text: insertText });
  }

  if (result.length === 0) {
    return [{ ...extractInlineStyle(fallbackStyle), text: "" }];
  }

  return mergeAdjacentSpans(result);
}

/**
 * Reconciles a plain-text edit from a contentEditable element back into `prev` RichText without
 * losing inline formatting on untouched text.
 */
export function applyPlainTextEdit(
  prev: RichText,
  nextPlainText: string,
  fallbackStyle?: Partial<Omit<TextSpan, "text">>,
  caretAfter?: number,
): RichText {
  const oldText = richTextToPlainText(prev);
  if (oldText === nextPlainText) return prev;
  if (nextPlainText.length === 0) {
    return [{ ...extractInlineStyle(fallbackStyle), text: "" }];
  }
  if (oldText.length === 0) {
    return [{ ...extractInlineStyle(prev[0] ?? fallbackStyle), text: nextPlainText }];
  }

  const minLen = Math.min(oldText.length, nextPlainText.length);
  let prefixLen = 0;
  while (prefixLen < minLen && oldText[prefixLen] === nextPlainText[prefixLen]) {
    prefixLen++;
  }

  if (caretAfter !== undefined) {
    const delta = nextPlainText.length - oldText.length;
    const maxPrefix = delta > 0 ? Math.max(0, caretAfter - delta) : Math.max(0, caretAfter);
    if (prefixLen > maxPrefix) {
      prefixLen = maxPrefix;
    }
  }

  let suffixLen = 0;
  while (
    suffixLen < minLen - prefixLen &&
    oldText[oldText.length - 1 - suffixLen] === nextPlainText[nextPlainText.length - 1 - suffixLen]
  ) {
    suffixLen++;
  }

  const deleteEnd = oldText.length - suffixLen;
  const inserted = nextPlainText.slice(prefixLen, nextPlainText.length - suffixLen);
  return spliceRichText(prev, prefixLen, deleteEnd, inserted, fallbackStyle);
}

function isBoldWeight(weight?: string): boolean {
  if (!weight) return false;
  const normalized = weight.toLowerCase();
  if (normalized === "bold" || normalized === "bolder") return true;
  const num = Number(normalized);
  return Number.isFinite(num) && num >= 600;
}

/**
 * Toggles bold (`fontWeight`) on `[start, end)` or the entire text if no range is selected.
 */
export function toggleBoldInRange(
  richText: RichText,
  start: number,
  end: number,
  defaultWeight?: string,
): RichText {
  const totalLen = richTextToPlainText(richText).length;
  if (totalLen === 0) return richText;

  if (start === end) {
    const allBold = richText.every((s) => isBoldWeight(s.fontWeight ?? defaultWeight));
    const nextWeight = allBold ? "normal" : "bold";
    return mergeAdjacentSpans(richText.map((s) => ({ ...s, fontWeight: nextWeight })));
  }

  const common = getCommonStyleValue(richText, start, end, "fontWeight");
  const allBold = common !== "mixed" && isBoldWeight(common ?? defaultWeight);
  return applyStyleToRange(richText, start, end, {
    fontWeight: allBold ? "normal" : "bold",
  });
}

/**
 * Toggles an inline `fontStyle` (`italic`, `underline`, `line-through`) on `[start, end)` or the
 * entire text if no range is selected.
 */
export function toggleFontStyleInRange(
  richText: RichText,
  start: number,
  end: number,
  targetStyle: "italic" | "underline" | "line-through",
  defaultFontStyle?: TextSpan["fontStyle"],
): RichText {
  const totalLen = richTextToPlainText(richText).length;
  if (totalLen === 0) return richText;

  if (start === end) {
    const allActive = richText.every((s) => (s.fontStyle ?? defaultFontStyle) === targetStyle);
    const nextStyle: TextSpan["fontStyle"] = allActive ? "normal" : targetStyle;
    return mergeAdjacentSpans(richText.map((s) => ({ ...s, fontStyle: nextStyle })));
  }

  const common = getCommonStyleValue(richText, start, end, "fontStyle");
  const allActive = common !== "mixed" && (common ?? defaultFontStyle) === targetStyle;
  return applyStyleToRange(richText, start, end, {
    fontStyle: allActive ? "normal" : targetStyle,
  });
}
