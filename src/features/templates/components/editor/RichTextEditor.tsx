"use client";

import React, { useRef, useEffect, useState } from "react";
import {
  RichText,
  TextSpan,
  applyPlainTextEdit,
  applyStyleToRange,
  getSelectionOffsets,
  richTextToPlainText,
  spliceRichText,
  toggleBoldInRange,
  toggleFontStyleInRange,
} from "@/types/rich-text";

interface RichTextEditorProps {
  value: RichText;
  onChange: (richText: RichText) => void;
  onSelectionChange?: (start: number, end: number) => void;
  className?: string;
  style?: React.CSSProperties;
  // Layer-level default styles (used when typing new text)
  defaultStyle?: Partial<Omit<TextSpan, "text">>;
}

const MAX_HISTORY = 100;

function serializeRichText(richText: RichText): string {
  return JSON.stringify(
    richText.map((span) => [
      span.text,
      span.fontWeight ?? "",
      span.fontFamily ?? "",
      span.fontStyle ?? "",
      span.textTransform ?? "",
      span.color ?? "",
      span.fontSize ?? "",
    ]),
  );
}

function getEditorPlainText(container: HTMLElement): string {
  // Normalise non-breaking spaces that browsers sometimes insert in contentEditable.
  return (container.textContent ?? "").replace(/\u00a0/g, " ");
}

function renderSpansToDom(container: HTMLElement, richText: RichText): void {
  const fragment = document.createDocumentFragment();
  for (const item of richText) {
    const span = document.createElement("span");
    if (item.fontWeight) span.style.fontWeight = item.fontWeight;
    if (item.fontFamily) span.style.fontFamily = item.fontFamily;
    if (item.fontStyle === "underline" || item.fontStyle === "line-through") {
      span.style.fontStyle = "normal";
      span.style.textDecoration = item.fontStyle;
    } else if (item.fontStyle) {
      span.style.fontStyle = item.fontStyle;
    }
    span.textContent = item.text;
    fragment.appendChild(span);
  }
  container.replaceChildren(fragment);
}

function findNodePosition(
  container: HTMLElement,
  targetOffset: number,
): { node: Node; offset: number } | null {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, null);
  let lastNode: Node | null = null;
  let currentOffset = 0;

  while (walker.nextNode()) {
    const node = walker.currentNode;
    const len = node.textContent?.length ?? 0;
    if (currentOffset + len >= targetOffset) {
      return { node, offset: Math.max(0, Math.min(targetOffset - currentOffset, len)) };
    }
    currentOffset += len;
    lastNode = node;
  }

  if (lastNode) {
    return { node: lastNode, offset: lastNode.textContent?.length ?? 0 };
  }
  return null;
}

function restoreSelectionOffsets(container: HTMLElement, start: number, end: number): void {
  try {
    const selection = window.getSelection();
    if (!selection) return;
    const range = document.createRange();
    const startPos = findNodePosition(container, start);
    if (!startPos) {
      range.setStart(container, 0);
      range.collapse(true);
    } else if (start === end) {
      range.setStart(startPos.node, startPos.offset);
      range.collapse(true);
    } else {
      const endPos = findNodePosition(container, end) ?? startPos;
      range.setStart(startPos.node, startPos.offset);
      range.setEnd(endPos.node, endPos.offset);
    }
    selection.removeAllRanges();
    selection.addRange(range);
  } catch {
    // Ignore selection restoration errors when the DOM is detaching.
  }
}

export function RichTextEditor({
  value,
  onChange,
  onSelectionChange,
  className,
  style,
  defaultStyle,
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const lastSignatureRef = useRef<string>("");
  const pendingSelectionRef = useRef<{ start: number; end: number } | null>(null);
  const historyRef = useRef<{ past: RichText[]; future: RichText[] }>({ past: [], future: [] });
  const [isComposing, setIsComposing] = useState(false);

  const commitChange = (next: RichText, nextSelection?: { start: number; end: number }) => {
    const past = historyRef.current.past;
    past.push(value);
    if (past.length > MAX_HISTORY) past.shift();
    historyRef.current.future = [];

    if (nextSelection) {
      pendingSelectionRef.current = nextSelection;
    }
    onChange(next);
    if (nextSelection && onSelectionChange) {
      onSelectionChange(nextSelection.start, nextSelection.end);
    }
  };

  const handleSelectionChange = () => {
    if (!editorRef.current || !onSelectionChange) return;
    const offsets = getSelectionOffsets(editorRef.current);
    if (offsets) {
      onSelectionChange(offsets.start, offsets.end);
    }
  };

  const handleInput = () => {
    if (isComposing || !editorRef.current) return;
    const offsets = getSelectionOffsets(editorRef.current);
    const caret = offsets?.end;
    const nextPlainText = getEditorPlainText(editorRef.current);
    const nextRichText = applyPlainTextEdit(value, nextPlainText, defaultStyle, caret);

    // Force DOM reconciliation on the next effect tick so browser-mutated nodes match our spans.
    lastSignatureRef.current = "";
    const caretPos = caret ?? nextPlainText.length;
    commitChange(nextRichText, { start: caretPos, end: caretPos });
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    if (!editorRef.current) return;
    e.preventDefault();
    const text = e.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n");
    const offsets = getSelectionOffsets(editorRef.current) ?? {
      start: richTextToPlainText(value).length,
      end: richTextToPlainText(value).length,
    };
    const nextRichText = spliceRichText(value, offsets.start, offsets.end, text, defaultStyle);
    const nextCaret = offsets.start + text.length;
    lastSignatureRef.current = "";
    commitChange(nextRichText, { start: nextCaret, end: nextCaret });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (isComposing || !editorRef.current) return;

    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();

    if (e.key === "Enter" && !mod) {
      e.preventDefault();
      const offsets = getSelectionOffsets(editorRef.current) ?? {
        start: richTextToPlainText(value).length,
        end: richTextToPlainText(value).length,
      };
      const nextRichText = spliceRichText(value, offsets.start, offsets.end, "\n", defaultStyle);
      const nextCaret = offsets.start + 1;
      lastSignatureRef.current = "";
      commitChange(nextRichText, { start: nextCaret, end: nextCaret });
      return;
    }

    if (!mod || e.altKey) return;

    // Undo / Redo
    if (key === "z" && !e.shiftKey) {
      const previous = historyRef.current.past.pop();
      if (!previous) return;
      e.preventDefault();
      historyRef.current.future.push(value);
      const len = richTextToPlainText(previous).length;
      lastSignatureRef.current = "";
      pendingSelectionRef.current = { start: len, end: len };
      onChange(previous);
      onSelectionChange?.(len, len);
      return;
    }

    if (key === "y" || (key === "z" && e.shiftKey)) {
      const next = historyRef.current.future.pop();
      if (!next) return;
      e.preventDefault();
      historyRef.current.past.push(value);
      const len = richTextToPlainText(next).length;
      lastSignatureRef.current = "";
      pendingSelectionRef.current = { start: len, end: len };
      onChange(next);
      onSelectionChange?.(len, len);
      return;
    }

    const offsets = getSelectionOffsets(editorRef.current);
    if (!offsets) return;

    if (key === "b" && !e.shiftKey) {
      e.preventDefault();
      const next = toggleBoldInRange(value, offsets.start, offsets.end, defaultStyle?.fontWeight);
      commitChange(next, offsets);
      return;
    }

    if (key === "i" && !e.shiftKey) {
      e.preventDefault();
      const next = toggleFontStyleInRange(
        value,
        offsets.start,
        offsets.end,
        "italic",
        defaultStyle?.fontStyle,
      );
      commitChange(next, offsets);
      return;
    }

    if (key === "u" && !e.shiftKey) {
      e.preventDefault();
      const next = toggleFontStyleInRange(
        value,
        offsets.start,
        offsets.end,
        "underline",
        defaultStyle?.fontStyle,
      );
      commitChange(next, offsets);
      return;
    }

    if (key === "x" && e.shiftKey) {
      e.preventDefault();
      const next = toggleFontStyleInRange(
        value,
        offsets.start,
        offsets.end,
        "line-through",
        defaultStyle?.fontStyle,
      );
      commitChange(next, offsets);
    }
  };

  // Sync DOM spans whenever text OR inline formatting changes.
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;

    const signature = serializeRichText(value);
    if (signature === lastSignatureRef.current) return;
    lastSignatureRef.current = signature;

    const isFocused = document.activeElement === el;
    const savedSelection =
      pendingSelectionRef.current ?? (isFocused ? getSelectionOffsets(el) : null);
    pendingSelectionRef.current = null;

    renderSpansToDom(el, value);

    if (isFocused && savedSelection) {
      restoreSelectionOffsets(el, savedSelection.start, savedSelection.end);
    }
  }, [value]);

  return (
    <div
      ref={editorRef}
      contentEditable
      suppressContentEditableWarning
      onInput={handleInput}
      onPaste={handlePaste}
      onKeyDown={handleKeyDown}
      onSelect={handleSelectionChange}
      onMouseUp={handleSelectionChange}
      onKeyUp={handleSelectionChange}
      onCompositionStart={() => setIsComposing(true)}
      onCompositionEnd={() => {
        setIsComposing(false);
        handleInput();
      }}
      className={className}
      style={{
        outline: "none",
        minHeight: "24px",
        ...style,
      }}
    />
  );
}

// Helper hook to apply styles to selection
export function useRichTextSelection(richText: RichText, onChange: (richText: RichText) => void) {
  const [selectionRange, setSelectionRange] = useState<{ start: number; end: number }>({
    start: 0,
    end: 0,
  });

  const applyStyle = (style: Partial<Omit<TextSpan, "text">>) => {
    const { start, end } = selectionRange;

    if (start === end) {
      const newRichText = richText.map((span) => ({ ...span, ...style }));
      onChange(newRichText);
    } else {
      const newRichText = applyStyleToRange(richText, start, end, style);
      onChange(newRichText);
    }
  };

  return {
    selectionRange,
    setSelectionRange,
    applyStyle,
  };
}
