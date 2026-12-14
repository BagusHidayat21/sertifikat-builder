import type { RichText, TextTransform } from "@/types/rich-text";

const LOCALE = "id-ID";
const LETTER_RE = /\p{L}/u;
const WORD_BREAK_RE = /[\s\-/(\["'“‘\n\r]/;
const SENTENCE_END_RE = /[.!?]/;
const PLACEHOLDER_SPLIT_RE = /(\{[^{}]+\})/g;

export interface TextTransformOptions {
  /** Keep `{variable}` tokens untouched (used in editor preview before substitution). */
  preservePlaceholders?: boolean;
}

function transformSentenceSegment(
  segment: string,
  state: { atSentenceStart: boolean; sawSentenceEnd: boolean },
): string {
  const lowered = segment.toLocaleLowerCase(LOCALE);
  let out = "";

  for (const ch of lowered) {
    if (ch === "\n" || ch === "\r") {
      state.atSentenceStart = true;
      state.sawSentenceEnd = false;
      out += ch;
      continue;
    }

    if (SENTENCE_END_RE.test(ch)) {
      state.sawSentenceEnd = true;
      out += ch;
      continue;
    }

    if (state.sawSentenceEnd && /\s/.test(ch)) {
      state.atSentenceStart = true;
      state.sawSentenceEnd = false;
      out += ch;
      continue;
    }

    if (LETTER_RE.test(ch)) {
      if (state.atSentenceStart) {
        out += ch.toLocaleUpperCase(LOCALE);
        state.atSentenceStart = false;
      } else {
        out += ch;
      }
      state.sawSentenceEnd = false;
      continue;
    }

    // Digits or other non-quote punctuation after a sentence boundary end the boundary.
    if (/\d/.test(ch)) {
      state.atSentenceStart = false;
      state.sawSentenceEnd = false;
    }
    out += ch;
  }

  return out;
}

function transformTitleSegment(segment: string, state: { atWordStart: boolean }): string {
  const lowered = segment.toLocaleLowerCase(LOCALE);
  let out = "";

  for (const ch of lowered) {
    if (WORD_BREAK_RE.test(ch)) {
      state.atWordStart = true;
      out += ch;
      continue;
    }
    if (LETTER_RE.test(ch)) {
      if (state.atWordStart) {
        out += ch.toLocaleUpperCase(LOCALE);
        state.atWordStart = false;
      } else {
        out += ch;
      }
      continue;
    }
    if (/\d/.test(ch)) {
      state.atWordStart = false;
    }
    out += ch;
  }

  return out;
}

function advanceSentenceState(
  segment: string,
  state: { atSentenceStart: boolean; sawSentenceEnd: boolean },
): void {
  for (const ch of segment) {
    if (ch === "\n" || ch === "\r") {
      state.atSentenceStart = true;
      state.sawSentenceEnd = false;
    } else if (SENTENCE_END_RE.test(ch)) {
      state.sawSentenceEnd = true;
    } else if (state.sawSentenceEnd && /\s/.test(ch)) {
      state.atSentenceStart = true;
      state.sawSentenceEnd = false;
    } else if (LETTER_RE.test(ch) || /\d/.test(ch)) {
      state.atSentenceStart = false;
      state.sawSentenceEnd = false;
    }
  }
}

function advanceWordState(segment: string, state: { atWordStart: boolean }): void {
  for (const ch of segment) {
    if (WORD_BREAK_RE.test(ch)) {
      state.atWordStart = true;
    } else if (LETTER_RE.test(ch) || /\d/.test(ch)) {
      state.atWordStart = false;
    }
  }
}

function applyTransformWithState(
  text: string,
  transform: TextTransform | undefined,
  sentenceState: { atSentenceStart: boolean; sawSentenceEnd: boolean },
  wordState: { atWordStart: boolean },
  preservePlaceholders: boolean,
): string {
  if (!text) return text;
  const mode: TextTransform = transform ?? "none";

  if (!preservePlaceholders || !text.includes("{")) {
    if (mode === "none") {
      advanceSentenceState(text, sentenceState);
      advanceWordState(text, wordState);
      return text;
    }
    if (mode === "uppercase") {
      advanceSentenceState(text, sentenceState);
      advanceWordState(text, wordState);
      return text.toLocaleUpperCase(LOCALE);
    }
    if (mode === "lowercase") {
      advanceSentenceState(text, sentenceState);
      advanceWordState(text, wordState);
      return text.toLocaleLowerCase(LOCALE);
    }
    if (mode === "capitalize") {
      advanceSentenceState(text, sentenceState);
      return transformTitleSegment(text, wordState);
    }
    advanceWordState(text, wordState);
    return transformSentenceSegment(text, sentenceState);
  }

  return text
    .split(PLACEHOLDER_SPLIT_RE)
    .map((part) => {
      if (part.startsWith("{") && part.endsWith("}") && part.length >= 3) {
        sentenceState.atSentenceStart = false;
        sentenceState.sawSentenceEnd = false;
        wordState.atWordStart = false;
        return part;
      }
      return applyTransformWithState(part, mode, sentenceState, wordState, false);
    })
    .join("");
}

/**
 * Applies a text-case transformation (`none`, `sentence`, `uppercase`, `lowercase`, `capitalize`)
 * consistently across editor preview, name-fit measurement, PNG canvas, and vector PDF rendering.
 */
export function applyTextTransform(
  text: string,
  transform: TextTransform | undefined,
  options: TextTransformOptions = {},
): string {
  if (!text || !transform || transform === "none") return text;
  return applyTransformWithState(
    text,
    transform,
    { atSentenceStart: true, sawSentenceEnd: false },
    { atWordStart: true },
    Boolean(options.preservePlaceholders),
  );
}

/**
 * Applies text-case transformations across a `RichText` span array, honoring per-span overrides
 * while tracking sentence/word boundaries across adjacent spans.
 */
export function applyTextTransformToRichText(
  richText: RichText,
  layerTransform?: TextTransform,
  options: TextTransformOptions = {},
): RichText {
  const hasAnyTransform =
    (layerTransform && layerTransform !== "none") ||
    richText.some((span) => span.textTransform && span.textTransform !== "none");
  if (!hasAnyTransform) return richText;

  const sentenceState = { atSentenceStart: true, sawSentenceEnd: false };
  const wordState = { atWordStart: true };
  const preservePlaceholders = Boolean(options.preservePlaceholders);

  return richText.map((span) => {
    const mode = span.textTransform ?? layerTransform ?? "none";
    const transformed = applyTransformWithState(
      span.text,
      mode,
      sentenceState,
      wordState,
      preservePlaceholders,
    );
    return transformed === span.text ? span : { ...span, text: transformed };
  });
}
