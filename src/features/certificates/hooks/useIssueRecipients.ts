"use client";

import { useMemo, useState } from "react";
import type { Member } from "@/features/members";
import {
  checkRows,
  type ExcelTarget,
  filledManualRows,
  isEmail,
  isSheetSource,
  type ManualRecipient,
} from "../issue-plan";
import { usePasteSheet } from "./usePasteSheet";

export type IssueSource = "list" | "excel" | "paste" | "manual";

/** Most rows one issue takes, from a file or pasted. */
export const MAX_SHEET_ROWS = 2000;

export interface ExcelSheet {
  fileName: string;
  columns: string[];
  rows: Record<string, string>[];
  /** Row number of the first data row in the source (2 below a header, the default). */
  firstRow?: number;
}

/** A recipient as the details and review steps see them, whatever the source. */
export interface IssueRecipient {
  key: string;
  name: string;
  email: string;
}

let manualCounter = 0;
export const blankManualRow = (): ManualRecipient => ({
  key: `temp-manual-${++manualCounter}`,
  name: "",
  email: "",
});

interface UseIssueRecipientsOptions {
  members: Member[];
  targets: ExcelTarget[];
  initialSource: IssueSource;
  untitledColumn: (position: number) => string;
}

/**
 * Who gets a certificate: saved recipients, an Excel file, pasted rows or typed-in people. An
 * Excel file and pasted rows are both a sheet, checked the same way; each keeps its own matching.
 */
export function useIssueRecipients({
  members,
  targets,
  initialSource,
  untitledColumn,
}: UseIssueRecipientsOptions) {
  const [source, setSource] = useState<IssueSource>(initialSource);
  const [selected, setSelected] = useState<string[]>([]);
  const [fileSheet, setSheet] = useState<ExcelSheet | null>(null);
  const [fileMapping, setFileMapping] = useState<Record<string, string>>({});
  const [manual, setManual] = useState<ManualRecipient[]>(() => [blankManualRow()]);
  const paste = usePasteSheet(targets, untitledColumn);

  const fromSheet = isSheetSource(source);
  const pasted = paste.sheet;
  const sheet = useMemo<ExcelSheet | null>(() => {
    if (source === "excel") return fileSheet;
    return source === "paste" && pasted ? { fileName: "", ...pasted } : null;
  }, [source, fileSheet, pasted]);
  const mapping = source === "paste" ? paste.mapping : fileMapping;
  const setMapping = source === "paste" ? paste.setMapping : setFileMapping;

  const recipients: IssueRecipient[] = useMemo(() => {
    if (source === "list") {
      const byId = new Map(members.map((m) => [m.id, m]));
      return selected
        .map((id) => byId.get(id))
        .filter((m): m is Member => Boolean(m))
        .map((m) => ({ key: m.id, name: m.name, email: m.email ?? "" }));
    }
    if (source === "manual") return filledManualRows(manual);
    return [];
  }, [source, selected, members, manual]);

  const problems = useMemo(
    () => (sheet ? checkRows(sheet.rows, mapping, targets, sheet.firstRow) : []),
    [sheet, mapping, targets],
  );
  const unmapped = targets.filter((target) => target.required && !mapping[target.id]);
  const count = fromSheet ? (sheet?.rows.length ?? 0) : recipients.length;
  const badEmails =
    source === "manual" ? recipients.filter((r) => r.email && !isEmail(r.email)) : [];

  /** Why the recipients step cannot be left yet (null = it can). */
  function recipientsBlocker(): string | null {
    if (fromSheet) {
      if (!sheet || sheet.rows.length === 0) {
        return source === "paste" ? "app.issue.block.paste" : "app.issue.block.excel";
      }
      if (sheet.rows.length > MAX_SHEET_ROWS) return "app.issue.block.tooMany";
      return unmapped.length > 0 ? "app.issue.block.mapping" : null;
    }
    if (count === 0) return "app.issue.block.recipients";
    return badEmails.length > 0 ? "app.issue.block.email" : null;
  }

  /** Column matching belongs to a template's values: guess it again for another template. */
  function resetMapping() {
    setFileMapping({});
    paste.resetMapping();
  }

  function clearRecipients() {
    setSelected([]);
    setSheet(null);
    setFileMapping({});
    paste.clear();
    setManual([blankManualRow()]);
  }

  return {
    source,
    setSource,
    fromSheet,
    selected,
    setSelected,
    sheet,
    setSheet,
    mapping,
    setMapping,
    paste,
    manual,
    setManual,
    recipients,
    count,
    problems,
    unmapped,
    recipientsBlocker,
    resetMapping,
    clearRecipients,
  };
}
