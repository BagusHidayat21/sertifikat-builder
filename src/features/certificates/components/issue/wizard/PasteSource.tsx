"use client";

import { ClipboardCopy, Eraser } from "lucide-react";
import { useId } from "react";
import { toast } from "sonner";
import { inputStyles } from "@/components/site/Field";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import { MAX_SHEET_ROWS } from "../../../hooks/useIssueRecipients";
import type { PasteSheetState } from "../../../hooks/usePasteSheet";
import type { ExcelTarget } from "../../../issue-plan";
import { ColumnMapping } from "./ColumnMapping";

interface PasteSourceProps {
  paste: PasteSheetState;
  targets: ExcelTarget[];
  mapping: Record<string, string>;
  onMapping: (mapping: Record<string, string>) => void;
}

const PREVIEW_ROWS = 5;

/**
 * Paste rows copied from Excel or Google Sheets (or a list of names, one per line). They are read
 * as a table right away, shown, and matched to the template's values like an Excel file.
 */
export function PasteSource({ paste, targets, mapping, onMapping }: PasteSourceProps) {
  const { t } = useLanguage();
  const textId = useId();
  const hintId = useId();
  const { sheet } = paste;
  const tooMany = (sheet?.rows.length ?? 0) > MAX_SHEET_ROWS;

  async function copyTitles() {
    try {
      await navigator.clipboard.writeText(targets.map((target) => target.label).join("\t"));
      toast.success(t("app.issue.paste.titlesCopied"));
    } catch {
      toast.error(t("app.issue.paste.copyFailed"));
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 rounded-xl bg-surface px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
        <p id={hintId} className="text-ink-soft">
          {t("app.issue.paste.lead")}
        </p>
        <button
          type="button"
          onClick={() => void copyTitles()}
          className={cn(buttonStyles({ variant: "secondary", size: "sm" }), "shrink-0")}
        >
          <ClipboardCopy aria-hidden="true" />
          {t("app.issue.paste.copyTitles")}
        </button>
      </div>

      <div>
        <label htmlFor={textId} className="text-sm font-semibold text-ink">
          {t("app.issue.paste.label")}
        </label>
        <textarea
          id={textId}
          aria-describedby={hintId}
          value={paste.text}
          onChange={(event) => paste.setText(event.target.value)}
          rows={7}
          spellCheck={false}
          placeholder={t("app.issue.paste.placeholder")}
          className={cn(inputStyles, "mt-1.5 h-auto min-h-36 resize-y py-2.5 font-mono text-sm")}
        />
      </div>

      {sheet && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <p className="text-sm text-ink-soft">
              {t("app.issue.excel.rows", {
                count: sheet.rows.length,
                columns: sheet.columns.length,
              })}
            </p>
            <div className="flex items-center gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={paste.hasHeader}
                  onChange={(event) => paste.setHeader(event.target.checked)}
                  className="size-4 accent-brand"
                />
                {t("app.issue.paste.hasHeader")}
              </label>
              <button
                type="button"
                onClick={paste.clear}
                className={buttonStyles({ variant: "ghost", size: "sm" })}
              >
                <Eraser aria-hidden="true" />
                {t("app.issue.paste.clear")}
              </button>
            </div>
          </div>

          {tooMany && (
            <p role="alert" className="text-sm font-semibold text-danger">
              {t("app.issue.excel.tooMany", { max: MAX_SHEET_ROWS })}
            </p>
          )}

          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">{t("app.issue.paste.previewCaption")}</caption>
              <thead className="border-b border-line bg-surface/50 text-xs text-ink-soft">
                <tr>
                  <th scope="col" className="w-10 px-3 py-2 font-semibold">
                    #
                  </th>
                  {sheet.columns.map((column) => (
                    <th
                      key={column}
                      scope="col"
                      className="whitespace-nowrap px-3 py-2 font-semibold"
                    >
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {sheet.rows.slice(0, PREVIEW_ROWS).map((row, index) => (
                  <tr key={index}>
                    <td className="px-3 py-2 text-ink-soft">{index + 1}</td>
                    {sheet.columns.map((column) => (
                      <td key={column} className="max-w-56 truncate px-3 py-2 text-ink">
                        {row[column] || "–"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {sheet.rows.length > PREVIEW_ROWS && (
              <p className="border-t border-line px-3 py-2 text-xs text-ink-soft">
                {t("app.issue.paste.moreRows", { count: sheet.rows.length - PREVIEW_ROWS })}
              </p>
            )}
          </div>

          <ColumnMapping
            targets={targets}
            columns={sheet.columns}
            example={sheet.rows[0] ?? {}}
            mapping={mapping}
            onMapping={onMapping}
          />
        </>
      )}
    </div>
  );
}
