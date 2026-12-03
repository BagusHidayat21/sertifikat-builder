"use client";

import { Download, FileSpreadsheet, Loader2, RefreshCw, Upload } from "lucide-react";
import { type DragEvent, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { inputStyles } from "@/components/site/Field";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import type { ExcelSheet } from "../../../hooks/useIssueWizard";
import { type ExcelTarget, guessMapping } from "../../../issue-plan";

interface ExcelSourceProps {
  targets: ExcelTarget[];
  sheet: ExcelSheet | null;
  onSheet: (sheet: ExcelSheet | null) => void;
  mapping: Record<string, string>;
  onMapping: (mapping: Record<string, string>) => void;
  templateName: string;
}

const MAX_ROWS = 2000;
const MAX_BYTES = 5 * 1024 * 1024;

/** Upload a spreadsheet, then confirm which column feeds which value (guessed for you). */
export function ExcelSource({
  targets,
  sheet,
  onSheet,
  mapping,
  onMapping,
  templateName,
}: ExcelSourceProps) {
  const { t } = useLanguage();
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [dragging, setDragging] = useState(false);

  async function read(file: File) {
    if (file.size > MAX_BYTES) {
      toast.error(t("app.issue.excel.tooBig"));
      return;
    }
    setReading(true);
    try {
      const { parseExcelFile } = await import("@/lib/utils/excel-import");
      const rows = await parseExcelFile(file);
      if (rows.length === 0) {
        toast.error(t("app.issue.excel.empty"));
        return;
      }
      if (rows.length > MAX_ROWS) {
        toast.error(t("app.issue.excel.tooMany", { max: MAX_ROWS }));
        return;
      }
      const columns = Object.keys(rows[0]);
      onSheet({ fileName: file.name, columns, rows });
      onMapping(guessMapping(columns, targets));
    } catch {
      toast.error(t("app.issue.excel.unreadable"));
    } finally {
      setReading(false);
    }
  }

  async function downloadTemplate() {
    const XLSX = await import("xlsx");
    const headers = targets.map((target) => target.label);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([headers]), "Penerima");
    const safe = templateName.replace(/[^\w-]+/g, "-").slice(0, 40) || "template";
    XLSX.writeFile(book, `penerbitan-${safe}.xlsx`);
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void read(file);
  }

  const picker = (
    <input
      ref={input}
      id={inputId}
      type="file"
      accept=".xlsx,.xls,.csv"
      className="sr-only"
      onChange={(event) => {
        const file = event.target.files?.[0];
        if (file) void read(file);
        event.target.value = "";
      }}
    />
  );

  if (!sheet) {
    return (
      <div className="space-y-3">
        {picker}
        <label
          htmlFor={inputId}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            "flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors",
            dragging
              ? "border-brand bg-brand/5"
              : "border-line hover:border-ink/30 hover:bg-surface/50",
          )}
        >
          {reading ? (
            <Loader2
              className="size-6 animate-spin text-brand-strong motion-reduce:animate-none"
              aria-hidden="true"
            />
          ) : (
            <Upload className="size-6 text-brand-strong" aria-hidden="true" />
          )}
          <span className="font-semibold text-ink">{t("app.issue.excel.drop")}</span>
          <span className="text-sm text-ink-soft">{t("app.issue.excel.dropHint")}</span>
        </label>
        <div className="flex flex-col gap-2 rounded-xl bg-surface px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="text-ink-soft">{t("app.issue.excel.templateHint")}</p>
          <button
            type="button"
            onClick={() => void downloadTemplate()}
            className={buttonStyles({ variant: "secondary", size: "sm" })}
          >
            <Download aria-hidden="true" />
            {t("app.issue.excel.download")}
          </button>
        </div>
      </div>
    );
  }

  const first = sheet.rows[0] ?? {};
  return (
    <div className="space-y-4">
      {picker}
      <div className="flex items-center gap-3 rounded-xl border border-line px-4 py-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-verified/10 text-verified">
          <FileSpreadsheet className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{sheet.fileName}</p>
          <p className="text-xs text-ink-soft">
            {t("app.issue.excel.rows", { count: sheet.rows.length, columns: sheet.columns.length })}
          </p>
        </div>
        <button
          type="button"
          onClick={() => input.current?.click()}
          className={buttonStyles({ variant: "ghost", size: "sm" })}
        >
          <RefreshCw aria-hidden="true" />
          {t("app.issue.excel.replace")}
        </button>
      </div>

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
                  className="grid gap-2 px-4 py-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)] sm:items-center sm:gap-4"
                >
                  <span className="text-sm font-semibold text-ink">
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
                  <label>
                    <span className="sr-only">
                      {t("app.issue.excel.columnFor", { field: target.label })}
                    </span>
                    <select
                      value={column}
                      onChange={(e) => onMapping({ ...mapping, [target.id]: e.target.value })}
                      aria-invalid={missing || undefined}
                      className={cn(inputStyles, "h-10 pr-8 text-sm", missing && "border-warning")}
                    >
                      <option value="">{t("app.issue.excel.notUsed")}</option>
                      {sheet.columns.map((col) => (
                        <option key={col} value={col}>
                          {col}
                        </option>
                      ))}
                    </select>
                  </label>
                  <span className="truncate text-sm text-ink-soft">
                    {column ? first[column] || "–" : "–"}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
