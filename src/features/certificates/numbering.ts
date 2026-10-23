/**
 * Template-driven certificate numbering (see NumberingConfig in @/types/template-layout).
 */
import { supabaseClient } from "@/lib/supabase/client";
import type { NumberingConfig, TemplateLayoutConfig } from "@/types/template-layout";

export interface AllocatedNumbers {
  certificateNo: string;
  checkNumber?: string;
  /** Extra numbered variables (NumberingConfig.variables), already formatted. */
  variables: Record<string, string>;
}

/** Expand {SEQ[:n]}, {YYYY}, {YY}, {MM}, {DD} in a pattern. `issueDate` is "YYYY-MM-DD". */
export function formatNumberPattern(pattern: string, seq: number, issueDate: string): string {
  const [yyyy = "", mm = "", dd = ""] = issueDate.slice(0, 10).split("-");
  return pattern
    .replace(/\{SEQ(?::(\d+))?\}/g, (_, width?: string) =>
      String(seq).padStart(width ? Number(width) : 0, "0"),
    )
    .replace(/\{YYYY\}/g, yyyy)
    .replace(/\{YY\}/g, yyyy.slice(2))
    .replace(/\{MM\}/g, mm)
    .replace(/\{DD\}/g, dd);
}

/** Reserve the next sequence number for this template's counter and format every pattern with it. */
export async function allocateCertificateNumbers(
  config: NumberingConfig,
  issueDate: string,
): Promise<AllocatedNumbers> {
  const scope = formatNumberPattern(config.sequenceKey, 0, issueDate);
  const { data, error } = await supabaseClient.rpc("next_certificate_seq", { p_scope: scope });
  if (error || typeof data !== "number") {
    throw new Error(`Failed to allocate certificate number: ${error?.message ?? "no value"}`);
  }
  const fmt = (pattern: string) => formatNumberPattern(pattern, data, issueDate);
  return {
    certificateNo: fmt(config.certificateNo),
    checkNumber: config.checkNumber ? fmt(config.checkNumber) : undefined,
    variables: Object.fromEntries(
      Object.entries(config.variables ?? {}).map(([key, pattern]) => [key, fmt(pattern)]),
    ),
  };
}

/** Public verification URL for a certificate code (certificate_no or check_number). */
export function buildVerifyUrl(code: string): string {
  const base =
    process.env.NEXT_PUBLIC_APP_URL ||
    (typeof window !== "undefined" ? window.location.origin : "");
  return `${base.replace(/\/$/, "")}/cek/${code.split("/").map(encodeURIComponent).join("/")}`;
}

/**
 * Variables the generator fills by itself (numbers, verification link, uppercase name).
 * They must never be requested as Excel columns or manual inputs.
 */
export function systemVariableNames(layout?: TemplateLayoutConfig | null): Set<string> {
  return new Set([
    "check_number",
    "verify_url",
    "nama_kapital",
    ...Object.keys(layout?.numbering?.variables ?? {}),
  ]);
}
