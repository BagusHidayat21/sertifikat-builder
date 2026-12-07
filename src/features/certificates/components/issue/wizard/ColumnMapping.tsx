"use client";

import { inputStyles } from "@/components/site/Field";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import type { ExcelTarget } from "../../../issue-plan";

interface ColumnMappingProps {
  targets: ExcelTarget[];
  /** Columns of the uploaded or pasted rows. */
  columns: string[];
  /** The first row, shown as an example next to each choice. */
  example: Record<string, string>;
  mapping: Record<string, string>;
  onMapping: (mapping: Record<string, string>) => void;
}

/** Which column feeds each value the template needs (guessed first, the person confirms). */
export function ColumnMapping({
  targets,
  columns,
  example,
  mapping,
  onMapping,
}: ColumnMappingProps) {
  const { t } = useLanguage();
  return (
    <div>
      <h3 className="text-sm font-semibold text-ink">{t("app.issue.excel.mapTitle")}</h3>
      <p className="mt-0.5 text-sm text-ink-soft">{t("app.issue.excel.mapLead")}</p>
      <div className="mt-3 overflow-hidden rounded-xl border border-line">
        <div className="hidden grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)] gap-4 border-b border-line bg-surface/50 px-4 py-2 text-xs font-semibold text-ink-soft sm:grid">
          <span>{t("app.issue.excel.colValue")}</span>
          <span>{t("app.issue.excel.colColumn")}</span>
          <span>{t("app.issue.excel.colExample")}</span>
        </div>
        <ul className="divide-y divide-line">
          {targets.map((target) => {
            const column = mapping[target.id] ?? "";
            const missing = target.required && !column;
            return (
              <li
                key={target.id}
                className="grid grid-cols-1 gap-2 px-4 py-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)] sm:items-center sm:gap-4"
              >
                <span className="min-w-0 text-sm font-semibold text-ink">
                  {target.label}
                  {target.required ? (
                    <span className="ml-1 text-danger" aria-hidden="true">
                      *
                    </span>
                  ) : (
                    <span className="ml-1.5 text-xs font-normal text-ink-soft">
                      {t("app.issue.optional")}
                    </span>
                  )}
                </span>
                <label className="min-w-0">
                  <span className="sr-only">
                    {t("app.issue.excel.columnFor", { field: target.label })}
                  </span>
                  <select
                    value={column}
                    onChange={(e) => onMapping({ ...mapping, [target.id]: e.target.value })}
                    aria-invalid={missing || undefined}
                    className={cn(
                      inputStyles,
                      "h-10 min-w-0 pr-8 text-sm",
                      missing && "border-warning",
                    )}
                  >
                    <option value="">{t("app.issue.excel.notUsed")}</option>
                    {columns.map((col) => (
                      <option key={col} value={col}>
                        {col}
                      </option>
                    ))}
                  </select>
                </label>
                <span className="truncate text-sm text-ink-soft">
                  {column ? example[column] || "–" : "–"}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
