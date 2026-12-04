"use client";

import { useMemo, useState } from "react";
import type { ExcelTarget } from "../issue-plan";
import { readPaste, startingMapping } from "../paste-sheet";

const columnsKey = (columns: string[] | undefined) => columns?.join("\t") ?? "";

/**
 * Recipients pasted as text: the text, whether its first line holds column titles (detected until
 * the person decides), the sheet read from it, and the column matching. The matching is guessed
 * again whenever the pasted columns change; a correction the person made stays until then.
 */
export function usePasteSheet(targets: ExcelTarget[], untitled: (position: number) => string) {
  const [text, setText] = useState("");
  const [header, setHeader] = useState<boolean | null>(null);
  const [chosen, setChosen] = useState<Record<string, string> | null>(null);

  const result = useMemo(
    () => readPaste(text, header, targets, untitled),
    [text, header, targets, untitled],
  );
  const { sheet, hasHeader } = result;
  const mapping = useMemo(
    () => chosen ?? (sheet ? startingMapping(sheet, targets, hasHeader) : {}),
    [chosen, sheet, targets, hasHeader],
  );

  function changeText(next: string) {
    // Emptied: the next paste is detected afresh.
    const nextHeader = next.trim() ? header : null;
    const nextResult = readPaste(next, nextHeader, targets, untitled);
    if (
      columnsKey(nextResult.sheet?.columns) !== columnsKey(sheet?.columns) ||
      nextResult.hasHeader !== hasHeader
    ) {
      setChosen(null);
    }
    setHeader(nextHeader);
    setText(next);
  }

  function changeHeader(next: boolean) {
    setHeader(next);
    setChosen(null);
  }

  function clear() {
    setText("");
    setHeader(null);
    setChosen(null);
  }

  return {
    text,
    setText: changeText,
    hasHeader,
    setHeader: changeHeader,
    sheet,
    mapping,
    setMapping: setChosen,
    resetMapping: () => setChosen(null),
    clear,
  };
}

export type PasteSheetState = ReturnType<typeof usePasteSheet>;
