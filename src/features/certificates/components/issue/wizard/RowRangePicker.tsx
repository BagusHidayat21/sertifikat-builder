"use client";

import { AlertTriangle } from "lucide-react";
import { useId, useMemo } from "react";
import { inputStyles } from "@/components/site/Field";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import type { ExcelSheet } from "../../../hooks/useIssueWizard";
import type {
  ResolvedRowSelection,
  RowRange,
  RowSelectionError,
  RowSpan,
} from "../../../row-range";
import { type PickableSheetRow, RowPickList } from "./RowPickList";

interface RowRangePickerProps {
  sheet: ExcelSheet;
  /** Column mapping so the checkbox picker displays each row's recipient name. */
  mapping: Record<string, string>;
  /** Pasted rows count lines of the pasted text; a file counts its rows. */
  pasted: boolean;
  range: RowRange;
  span: RowSpan | null;
  selection: ResolvedRowSelection | null;
  onRange: (range: RowRange) => void;
  /** Jump the review preview directly to a chosen 1-based data row number. */
  onJumpToRecord?: (recordNumber: number) => void;
}

/**
 * Which rows of the file or pasted data are issued:
 * 1) All rows,
 * 2) A contiguous run ("Sebagian: data ke X sampai Y"),
 * 3) Specific comma-separated numbers / ranges ("Pilih data", synced with a searchable checkbox list).
 */
export function RowRangePicker({
  sheet,
  mapping,
  pasted,
  range,
  span,
  selection,
  onRange,
  onJumpToRecord,
}: RowRangePickerProps) {
  const { t } = useLanguage();
  const id = useId();
  const total = sheet.rows.length;
  // Where a contiguous run sits in the source: an Excel row or a line of the pasted text.
  const firstLine = (sheet.firstRow ?? 2) - 1;
  const where = pasted ? "app.issue.range.linesPaste" : "app.issue.range.rowsExcel";

  const invalid = range.mode !== "all" && (!selection || !selection.ok);
  const selectedIndices = selection?.ok ? selection.indices : [];

  const pickableRows = useMemo<PickableSheetRow[]>(() => {
    const nameCol = mapping.name;
    const secondaryCol = mapping.email || mapping.institusi || mapping.organization || "";
    return sheet.rows.map((row, index) => ({
      number: index + 1,
      name: nameCol ? String(row[nameCol] ?? "").trim() : "",
      secondary: secondaryCol ? String(row[secondaryCol] ?? "").trim() || undefined : undefined,
    }));
  }, [sheet.rows, mapping]);

  function chooseRange() {
    if (range.mode === "range") return;
    onRange({
      ...range,
      mode: "range",
      from: range.from || "1",
      to: range.to || String(total),
    });
  }

  function choosePick() {
    if (range.mode === "pick") return;
    onRange({ ...range, mode: "pick" });
  }

  function formatError(error: RowSelectionError | undefined): string {
    if (!error || error.code === "invalidRange") {
      return t("app.issue.range.invalid", { total });
    }
    switch (error.code) {
      case "empty":
        return t("app.issue.range.pickEmpty");
      case "invalidToken":
        return t("app.issue.range.pickInvalidToken", { token: error.token });
      case "reversedRange":
        return t("app.issue.range.pickReversed", { token: error.token });
      case "outOfBounds":
        return t("app.issue.range.pickOutOfBounds", { value: error.value, total: error.total });
    }
  }

  const radio = "size-4 shrink-0 accent-brand";
  const number = cn(inputStyles, "h-9 w-20 px-2 text-center text-sm");
  return (
    <fieldset className="min-w-0 rounded-xl border border-line px-3 pb-3 pt-1 sm:px-3.5">
      <legend className="px-1 text-sm font-semibold text-ink">{t("app.issue.range.title")}</legend>

      <div className="space-y-2.5 text-sm text-ink">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="radio"
              name={`${id}-range`}
              checked={range.mode === "all"}
              onChange={() => onRange({ ...range, mode: "all" })}
              className={radio}
            />
            {t("app.issue.range.all", { total })}
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name={`${id}-range`}
                checked={range.mode === "range"}
                onChange={chooseRange}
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
              value={range.mode === "range" ? range.from : ""}
              placeholder="1"
              onFocus={chooseRange}
              onChange={(event) => onRange({ ...range, mode: "range", from: event.target.value })}
              aria-invalid={range.mode === "range" && invalid}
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
              value={range.mode === "range" ? range.to : ""}
              placeholder={String(total)}
              onFocus={chooseRange}
              onChange={(event) => onRange({ ...range, mode: "range", to: event.target.value })}
              aria-invalid={range.mode === "range" && invalid}
              className={number}
            />
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name={`${id}-range`}
                checked={range.mode === "pick"}
                onChange={choosePick}
                className={radio}
              />
              {t("app.issue.range.pick")}
            </label>
            <label htmlFor={`${id}-pick`} className="sr-only">
              {t("app.issue.range.pickLabel")}
            </label>
            <input
              id={`${id}-pick`}
              type="text"
              value={range.mode === "pick" ? range.pick : ""}
              placeholder={t("app.issue.range.pickPlaceholder")}
              onFocus={choosePick}
              onChange={(event) => onRange({ ...range, mode: "pick", pick: event.target.value })}
              aria-invalid={range.mode === "pick" && invalid}
              className={cn(
                inputStyles,
                "h-9 w-full min-w-0 px-3 text-sm sm:w-auto sm:min-w-44 sm:flex-1",
              )}
            />
          </div>

          {range.mode === "pick" && (
            <RowPickList
              rows={pickableRows}
              selected={selectedIndices}
              onChangePickText={(pick) => onRange({ ...range, mode: "pick", pick })}
              onJumpToRecord={onJumpToRecord}
            />
          )}
        </div>
      </div>

      <p
        role={invalid ? "alert" : undefined}
        aria-live="polite"
        className={cn(
          "mt-2.5 flex items-start gap-2 text-xs",
          invalid ? "text-danger" : "text-ink-soft",
        )}
      >
        {invalid ? (
          <>
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {formatError(selection && !selection.ok ? selection.error : undefined)}
          </>
        ) : (
          selection?.ok && (
            <>
              {t("app.issue.range.chosen", { count: selection.indices.length })}
              {range.mode === "range" &&
                span &&
                ` · ${t(where, { from: span.start + firstLine, to: span.end + firstLine })}`}
              {range.mode === "pick" &&
                selection.hadDuplicates &&
                ` · ${t("app.issue.range.pickDeduplicated")}`}
            </>
          )
        )}
      </p>
    </fieldset>
  );
}
