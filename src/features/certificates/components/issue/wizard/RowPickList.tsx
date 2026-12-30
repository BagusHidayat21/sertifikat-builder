"use client";

import { Eye, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { inputStyles } from "@/components/site/Field";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { CLIENT_SEARCH_DEBOUNCE_MS, useDebounce } from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";
import { formatRowSelection } from "../../../row-range";

export interface PickableSheetRow {
  /** 1-based data row number. */
  number: number;
  name: string;
  secondary?: string;
}

interface RowPickListProps {
  rows: PickableSheetRow[];
  /** Currently selected 1-based row numbers (empty when text input is invalid/blank). */
  selected: number[];
  onChangePickText: (pickText: string) => void;
  /** Jump the certificate preview to the chosen 1-based row number (if selected). */
  onJumpToRecord?: (recordNumber: number) => void;
}

const checkbox = "size-4 shrink-0 rounded border-line accent-brand";

/**
 * Searchable checkbox list of sheet rows, synchronized two-way with the comma-separated
 * "Pilih data" text input (e.g. "1-3, 7, 10").
 */
export function RowPickList({
  rows,
  selected,
  onChangePickText,
  onJumpToRecord,
}: RowPickListProps) {
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, CLIENT_SEARCH_DEBOUNCE_MS);
  const picked = useMemo(() => new Set(selected), [selected]);

  const filtered = useMemo(() => {
    const needle = debouncedQuery.trim().toLowerCase();
    if (!needle) return rows;
    const strippedHash = needle.startsWith("#") ? needle.slice(1) : needle;
    return rows.filter(
      (row) =>
        row.name.toLowerCase().includes(needle) ||
        (row.secondary?.toLowerCase().includes(needle) ?? false) ||
        String(row.number) === strippedHash,
    );
  }, [rows, debouncedQuery]);

  const allFilteredPicked = filtered.length > 0 && filtered.every((row) => picked.has(row.number));

  function toggleOne(number: number) {
    const next = new Set(picked);
    if (next.has(number)) next.delete(number);
    else next.add(number);
    onChangePickText(formatRowSelection([...next]));
  }

  function toggleFiltered() {
    const next = new Set(picked);
    for (const row of filtered) {
      if (allFilteredPicked) next.delete(row.number);
      else next.add(row.number);
    }
    onChangePickText(formatRowSelection([...next]));
  }

  function clearAll() {
    onChangePickText("");
  }

  return (
    <div className="mt-2.5 overflow-hidden rounded-xl border border-line bg-paper">
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface/50 px-2.5 py-2">
        <label className="relative w-full min-w-0 sm:w-auto sm:min-w-44 sm:flex-1">
          <span className="sr-only">{t("app.issue.range.pickSearch")}</span>
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-soft"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("app.issue.range.pickSearch")}
            className={cn(inputStyles, "h-8 pl-8 text-xs")}
          />
        </label>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleFiltered}
            disabled={filtered.length === 0}
            className={cn(buttonStyles({ variant: "secondary", size: "sm" }), "h-8 px-2.5 text-xs")}
          >
            {allFilteredPicked
              ? t("app.issue.range.pickUnselectFiltered")
              : t("app.issue.range.pickSelectFiltered")}
          </button>
          {selected.length > 0 && (
            <button
              type="button"
              onClick={clearAll}
              className={cn(buttonStyles({ variant: "ghost", size: "sm" }), "h-8 px-2 text-xs")}
            >
              {t("app.issue.range.pickClear")}
            </button>
          )}
        </div>
      </div>

      <ul className="max-h-52 divide-y divide-line overflow-y-auto">
        {filtered.map((row) => {
          const isChecked = picked.has(row.number);
          return (
            <li
              key={row.number}
              className={cn(
                "flex items-center gap-2 px-3 py-2 transition-colors hover:bg-surface/60",
                isChecked && "bg-brand/5",
              )}
            >
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggleOne(row.number)}
                  className={checkbox}
                />
                <span className="w-8 shrink-0 text-right font-mono text-xs text-ink-soft">
                  #{row.number}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-ink">
                    {row.name || t("app.issue.range.pickUnnamed")}
                  </span>
                  {row.secondary && (
                    <span className="block truncate text-[11px] text-ink-soft">
                      {row.secondary}
                    </span>
                  )}
                </span>
              </label>
              {isChecked && onJumpToRecord && (
                <button
                  type="button"
                  onClick={() => onJumpToRecord(row.number)}
                  aria-label={t("app.issue.range.pickPreviewRow", { n: row.number })}
                  title={t("app.issue.range.pickPreviewRow", { n: row.number })}
                  className="grid size-7 shrink-0 place-items-center rounded-md text-ink-soft transition-colors hover:bg-surface hover:text-brand-strong"
                >
                  <Eye className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </li>
          );
        })}
        {filtered.length === 0 && (
          <li className="px-3 py-6 text-center text-xs text-ink-soft">
            {t("app.issue.list.noMatch")}
          </li>
        )}
      </ul>
    </div>
  );
}
