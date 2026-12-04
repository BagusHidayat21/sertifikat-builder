"use client";

import { AlertTriangle } from "lucide-react";
import { useId } from "react";
import { inputStyles } from "@/components/site/Field";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import type { ExcelSheet } from "../../../hooks/useIssueWizard";
import type { RowRange, RowSpan } from "../../../row-range";

interface RowRangePickerProps {
  sheet: ExcelSheet;
  /** Pasted rows count lines of the pasted text; a file counts its rows. */
  pasted: boolean;
  range: RowRange;
  span: RowSpan | null;
  onRange: (range: RowRange) => void;
}

/**
 * Which rows of the file or pasted data are issued, like a mail merge's "All / From … To …":
 * every row, or a run counted from the first person (row 1). Sits above the review preview,
 * which then steps through that run only.
 */
export function RowRangePicker({ sheet, pasted, range, span, onRange }: RowRangePickerProps) {
  const { t } = useLanguage();
  const id = useId();
  const total = sheet.rows.length;
  // Where the run sits in the source: an Excel row or a line of the pasted text.
  const firstLine = (sheet.firstRow ?? 2) - 1;
  const where = pasted ? "app.issue.range.linesPaste" : "app.issue.range.rowsExcel";
  const invalid = !range.all && !span;

  function choosePart() {
    if (!range.all) return;
    onRange({ all: false, from: range.from || "1", to: range.to || String(total) });
  }

  const radio = "size-4 shrink-0 accent-brand";
  const number = cn(inputStyles, "h-9 w-20 px-2 text-center text-sm");
  return (
    <fieldset className="rounded-xl border border-line px-3.5 pb-3 pt-1">
      <legend className="px-1 text-sm font-semibold text-ink">{t("app.issue.range.title")}</legend>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink">
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="radio"
            name={`${id}-range`}
            checked={range.all}
            onChange={() => onRange({ ...range, all: true })}
            className={radio}
          />
          {t("app.issue.range.all", { total })}
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="radio"
              name={`${id}-range`}
              checked={!range.all}
              onChange={choosePart}
              className={radio}
            />
            {t("app.issue.range.part")}
          </label>
          <label htmlFor={`${id}-from`} className="text-ink-soft">
            {t("app.issue.range.from")}
          </label>
          <input
            id={`${id}-from`}
            type="number"
            inputMode="numeric"
            min={1}
            max={total}
            value={range.all ? "" : range.from}
            placeholder="1"
            onFocus={choosePart}
            onChange={(event) => onRange({ ...range, all: false, from: event.target.value })}
            aria-invalid={invalid}
            className={number}
          />
          <label htmlFor={`${id}-to`} className="text-ink-soft">
            {t("app.issue.range.to")}
          </label>
          <input
            id={`${id}-to`}
            type="number"
            inputMode="numeric"
            min={1}
            max={total}
            value={range.all ? "" : range.to}
            placeholder={String(total)}
            onFocus={choosePart}
            onChange={(event) => onRange({ ...range, all: false, to: event.target.value })}
            aria-invalid={invalid}
            className={number}
          />
        </div>
      </div>

      <p
        role={invalid ? "alert" : undefined}
        aria-live="polite"
        className={cn(
          "mt-2 flex items-start gap-2 text-xs",
          invalid ? "text-danger" : "text-ink-soft",
        )}
      >
        {invalid ? (
          <>
            <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
            {t("app.issue.range.invalid", { total })}
          </>
        ) : (
          span && (
            <>
              {t("app.issue.range.chosen", { count: span.end - span.start + 1 })}
              {!range.all &&
                ` · ${t(where, { from: span.start + firstLine, to: span.end + firstLine })}`}
            </>
          )
        )}
      </p>
    </fieldset>
  );
}
