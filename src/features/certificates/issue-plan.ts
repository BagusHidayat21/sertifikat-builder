/**
 * What an issue needs from the person issuing, worked out from a template's layout, and how
 * their answers become the generator's parameters. Pure: no DOM, no I/O.
 */

import type { TemplateLayoutConfig, TextLayerConfig } from "@/types/template-layout";
import { calculateSimilarity, normalizeString } from "@/lib/utils/excel-mapping";
import { toIsoDate } from "@/lib/utils/excel-import";
import { extractVariablesFromLayer } from "@/lib/utils/variable-parser";
import { systemVariableNames } from "./numbering";

/** Layer ids the generator fills by itself (name, number, dates, description). */
const AUTO_IDS = new Set([
  "name",
  "nama",
  "certificate_no",
  "description",
  "issue_date",
  "expired_date",
  "score_date",
  "expiry_date",
]);

export interface IssueField {
  id: string;
  /** Human label from the id ("skor_t1" → "Skor T1"). */
  label: string;
  side: "certificate" | "score";
  /** The layer's own text, printed when no value is given (the field is then optional). */
  fallback?: string;
  /** The value is a date: asked with a date picker, read from Excel as a date. */
  date?: boolean;
  /** May be left empty: nothing is printed then (the layer is `optional`, e.g. table rows 2-8). */
  optional?: boolean;
}

/** Whether a field must be given: not when the layer prints its own text or may stay empty. */
export function isRequired(field: Pick<IssueField, "fallback" | "optional">): boolean {
  return !field.fallback && !field.optional;
}

export interface IssueFields {
  /** Front-side values beyond name/number/dates (e.g. "jabatan"). */
  custom: IssueField[];
  /** Back-side values (scores), which differ per recipient. */
  scores: IssueField[];
}

export function fieldLabel(id: string): string {
  return id
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function collect(
  layers: TextLayerConfig[] | undefined,
  side: IssueField["side"],
  system: Set<string>,
  dates: string[],
): IssueField[] {
  const ids: string[] = [];
  const fallbacks = new Map<string, string>();
  // A value is optional only when every layer that prints it says so.
  const required = new Set<string>();
  const note = (id: string, layer: TextLayerConfig) => {
    if (!ids.includes(id)) ids.push(id);
    if (!layer.optional) required.add(id);
  };
  for (const layer of layers ?? []) {
    const variables = extractVariablesFromLayer(layer);
    if (variables.length > 0) {
      // A layer with `{variables}` is filled through them, not by its own id.
      for (const variable of variables) {
        if (!system.has(variable) && !AUTO_IDS.has(variable)) note(variable, layer);
      }
      continue;
    }
    if (layer.useDefaultText || AUTO_IDS.has(layer.id) || system.has(layer.id)) continue;
    note(layer.id, layer);
    const own = layer.defaultText?.trim();
    if (own) fallbacks.set(layer.id, own);
  }
  return ids.map((id) => ({
    id,
    label: fieldLabel(id),
    side,
    fallback: fallbacks.get(id),
    date: dates.includes(id) || undefined,
    optional: !required.has(id) || undefined,
  }));
}

function rank(dates: string[], id: string): number {
  const index = dates.indexOf(id);
  return index === -1 ? dates.length : index;
}

/** The values a template asks for, beyond what the generator fills itself. */
export function issueFields(layout: TemplateLayoutConfig | null, dual: boolean): IssueFields {
  if (!layout?.certificate) return { custom: [], scores: [] };
  const system = systemVariableNames(layout);
  const dates = layout.dateVariables ?? [];
  // Date fields first, in the template's order (start before end), then the rest.
  const custom = collect(layout.certificate.textLayers, "certificate", system, dates).sort(
    (a, b) => rank(dates, a.id) - rank(dates, b.id),
  );
  const scores = dual
    ? collect(layout.score?.textLayers, "score", system, layout.dateVariables ?? []).filter(
        (field) => !custom.some((c) => c.id === field.id),
      )
    : [];
  return { custom, scores };
}

/* ── Excel ─────────────────────────────────────────────────────────────────────────────────── */

/** Sources whose recipients come as a table of rows (an Excel file or pasted cells). */
export function isSheetSource(source: string): source is "excel" | "paste" {
  return source === "excel" || source === "paste";
}

export interface ExcelTarget {
  id: string;
  label: string;
  required: boolean;
  date?: boolean;
}

/** The columns an Excel file can provide, required ones first. */
export function excelTargets(
  fields: IssueFields,
  labels: Record<string, string>,
  layout?: TemplateLayoutConfig | null,
): ExcelTarget[] {
  return [
    { id: "name", label: labels.name, required: true },
    ...fields.custom.map((f) => ({
      id: f.id,
      label: f.label,
      required: isRequired(f),
      date: f.date,
    })),
    ...fields.scores.map((f) => ({ id: f.id, label: f.label, required: isRequired(f) })),
    { id: "email", label: labels.email, required: false },
    { id: "certificate_no", label: labels.certificate_no, required: false },
    { id: "description", label: labels.description, required: false },
    // A template dated by one of its own dates (`issueDateFrom`) has no issue date column.
    ...(layout?.issueDateFrom
      ? []
      : [{ id: "issue_date", label: labels.issue_date, required: false }]),
  ];
}

const ALIASES: Record<string, string[]> = {
  name: ["nama", "nama lengkap", "nama peserta", "peserta", "penerima", "full name", "recipient"],
  email: ["email", "e-mail", "surel", "alamat email"],
  certificate_no: ["nomor sertifikat", "no sertifikat", "certificate number", "nomor"],
  description: ["deskripsi", "keterangan", "description"],
  issue_date: ["tanggal", "tanggal terbit", "date", "issue date"],
  selesai_tanggal: ["tanggal selesai", "selesai", "sampai", "sampai dengan", "sampai tanggal"],
  mulai_tanggal: ["tanggal mulai", "mulai", "mulai tanggal", "dari tanggal"],
};

/** Best column for each target: exact or alias match first, then similar names. */
export function guessMapping(columns: string[], targets: ExcelTarget[]): Record<string, string> {
  const mapping: Record<string, string> = {};
  const used = new Set<string>();
  const norm = (value: string) => normalizeString(value);

  for (const target of targets) {
    const names = [target.id, target.label, ...(ALIASES[target.id] ?? [])].map(norm);
    const exact = columns.find((col) => !used.has(col) && names.includes(norm(col)));
    if (exact) {
      mapping[target.id] = exact;
      used.add(exact);
    }
  }
  for (const target of targets) {
    if (mapping[target.id]) continue;
    let best: string | null = null;
    let score = 0;
    for (const col of columns) {
      if (used.has(col)) continue;
      const s = Math.max(
        calculateSimilarity(target.id, col),
        calculateSimilarity(target.label, col),
      );
      if (s > score && s >= 0.75) {
        best = col;
        score = s;
      }
    }
    if (best) {
      mapping[target.id] = best;
      used.add(best);
    }
  }
  return mapping;
}

export interface RowProblem {
  /** 1-based row number as the spreadsheet (or the pasted text) shows it; a header is row 1. */
  row: number;
  message: "nameEmpty" | "valueEmpty" | "dateInvalid";
  field?: string;
}

/** Problems that would stop rows from becoming certificates, found before anything is issued. */
export function checkRows(
  rows: Record<string, string>[],
  mapping: Record<string, string>,
  targets: ExcelTarget[],
  /** Row number of the first data row: 2 below a header, 1 for pasted rows without one. */
  firstRow = 2,
): RowProblem[] {
  const problems: RowProblem[] = [];
  rows.forEach((source, index) => {
    const row = index + firstRow;
    const value = (id: string) => (mapping[id] ? String(source[mapping[id]] ?? "").trim() : "");
    if (!value("name")) {
      problems.push({ row, message: "nameEmpty" });
      return;
    }
    for (const target of targets) {
      if (target.required && target.id !== "name" && !value(target.id)) {
        problems.push({ row, message: "valueEmpty", field: target.label });
      }
    }
    for (const id of ["issue_date", ...targets.filter((t) => t.date).map((t) => t.id)]) {
      const date = value(id);
      if (date && !toIsoDate(date)) problems.push({ row, message: "dateInvalid", field: date });
    }
  });
  return problems;
}

/** Rows with every mapped column copied under its field id, as the generator reads them. */
export function mapRows(
  rows: Record<string, string>[],
  mapping: Record<string, string>,
  fallbackDescription: string,
  /** The layout's `issueDateFrom`: each row is dated by that column. */
  issueDateFrom?: string,
): Array<Record<string, unknown>> {
  return rows.map((source) => {
    const row: Record<string, unknown> = { ...source };
    for (const [id, column] of Object.entries(mapping)) {
      if (column) row[id] = source[column];
    }
    if (!String(row.description ?? "").trim() && fallbackDescription) {
      row.description = fallbackDescription;
    }
    if (issueDateFrom) row.issue_date = row[issueDateFrom] ?? "";
    return row;
  });
}

/* ── Dates ─────────────────────────────────────────────────────────────────────────────────── */

export type Validity = "none" | "1" | "2" | "3" | "5" | "custom";

/** The validity a template starts the issue page on: its own choice, else 3 years. */
export function defaultValidity(layout: TemplateLayoutConfig | null | undefined): Validity {
  return layout?.defaultValidity ?? "3";
}

/**
 * The date a certificate number is made from. A template dated by one of its own dates (an
 * internship's end date) numbers each certificate by that date, so for Excel the first row's date
 * stands for the sample; otherwise it is the issue date.
 */
export function numberingDate(
  layout: TemplateLayoutConfig | null | undefined,
  excelRows: Record<string, string>[] | null,
  mapping: Record<string, string>,
  issueDate: string,
): string {
  const from = layout?.issueDateFrom;
  if (!from || !excelRows) return issueDate;
  return toIsoDate(String(excelRows[0]?.[mapping[from]] ?? "").trim()) || issueDate;
}

/** Expiry date for an issue date and a validity choice (YYYY-MM-DD); "" when it never expires. */
export function expiryFor(issueDate: string, validity: Validity, custom: string): string {
  if (validity === "none") return "";
  if (validity === "custom") return custom;
  const [y, m, d] = issueDate.split("-").map(Number);
  if (!y || !m || !d) return "";
  const date = new Date(Date.UTC(y + Number(validity), m - 1, d));
  // 29 February rolls over to 1 March in a non-leap year, which is what people expect.
  return date.toISOString().slice(0, 10);
}

/* ── Recipients typed in or picked from the list ───────────────────────────────────────────── */

export interface ManualRecipient {
  key: string;
  name: string;
  email: string;
}

/** Typed-in rows that have a name; the rest are blank lines still being filled. */
export function filledManualRows(rows: ManualRecipient[]): ManualRecipient[] {
  return rows.filter((row) => row.name.trim());
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/** Values the person still has to type ("" counts as missing; see isRequired). */
export function missingValues(fields: IssueField[], values: Record<string, string>): IssueField[] {
  return fields.filter((field) => isRequired(field) && !values[field.id]?.trim());
}
