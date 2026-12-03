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

// 32 symbols (no I, O, 0, 1 so a printed code is hard to misread); 256 % 32 === 0, so no modulo bias.
const RANDOM_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/** Unpredictable code of `length` symbols from the browser's CSPRNG (5 bits per symbol). */
export function randomCode(length: number): string {
  const bytes = new Uint8Array(Math.min(Math.max(length, 1), 64));
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => RANDOM_ALPHABET[b % RANDOM_ALPHABET.length]).join("");
}

/**
 * Expand {SEQ[:n]}, {RAND[:n]}, {YYYY}, {YY}, {MM}, {DD} in a pattern. `issueDate` is "YYYY-MM-DD".
 * {RAND} gives a new random code per occurrence, so use it once, in the verification code only.
 */
export function formatNumberPattern(pattern: string, seq: number, issueDate: string): string {
  const [yyyy = "", mm = "", dd = ""] = issueDate.slice(0, 10).split("-");
  return pattern
    .replace(/\{RAND(?::(\d+))?\}/g, (_, length?: string) =>
      randomCode(length ? Number(length) : 10),
    )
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

/**
 * What the template's numbers will look like, without reserving anything: every pattern formatted
 * with sequence 1. For previews only; the real sequence is taken when a certificate is issued.
 */
export function sampleNumbers(config: NumberingConfig, issueDate: string): AllocatedNumbers {
  const fmt = (pattern: string) => formatNumberPattern(pattern, 1, issueDate);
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
 * Variables the generator fills by itself (numbers, verification link, uppercase name, and the
 * standard certificate fields). They must never be requested as Excel columns or manual inputs.
 */
export function systemVariableNames(layout?: TemplateLayoutConfig | null): Set<string> {
  return new Set([
    "check_number",
    "verify_url",
    "nama_kapital",
    "name",
    "nama",
    "certificate_no",
    "issue_date",
    "expired_date",
    "description",
    ...Object.keys(layout?.numbering?.variables ?? {}),
    ...Object.keys(layout?.computed ?? {}),
  ]);
}
