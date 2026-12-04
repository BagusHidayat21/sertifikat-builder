/**
 * Values a template works out from the ones the person gave, so they are never typed by hand
 * (an average score, the predicate that follows it, a total of hours, a name in capitals). Pure:
 * no DOM, no I/O.
 */

import type { ComputedValue } from "@/types/template-layout";
import { toIsoDate } from "@/lib/utils/excel-import";
import { getScorePredicate } from "@/lib/utils/score-predicates";

/** Reads "82,9", "82.9" or 83 as a number; anything else (empty, text) is null. */
export function parseScore(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const text = value.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  return Number(text);
}

/** Indonesian decimal comma, no trailing zeros: 82.9 → "82,9", 83 → "83". */
function formatScore(value: number, decimals: number): string {
  return String(Number(value.toFixed(decimals))).replace(".", ",");
}

/** Whole months between two YYYY-MM-DD dates, both days counted; at least 1. Null when not a span. */
export function monthsBetween(start: string, end: string): number | null {
  const from = Date.parse(`${start}T00:00:00Z`);
  const to = Date.parse(`${end}T00:00:00Z`);
  if (Number.isNaN(from) || Number.isNaN(to) || to < from) return null;
  const days = (to - from) / 86_400_000 + 1;
  return Math.max(1, Math.round(days / 30.4375));
}

/**
 * The computed values of a template for one recipient. `data` holds everything known (Excel row,
 * scores, typed values). A value the person already gave is kept; one that cannot be worked out
 * (no numbers yet) is left out. A rule may use another computed value (a predicate of an average):
 * rules are retried until nothing new comes out, since a layout stored as jsonb loses key order.
 */
export function computeValues(
  computed: Record<string, ComputedValue> | undefined,
  data: Record<string, string>,
  /** Dates as YYYY-MM-DD by id, for rules that count between dates. */
  dates: Record<string, string> = {},
): Record<string, string> {
  const result: Record<string, string> = {};
  if (!computed) return result;
  const known = { ...data };
  let pending = Object.entries(computed).filter(([id]) => String(known[id] ?? "").trim() === "");
  let progress = true;
  while (progress && pending.length > 0) {
    progress = false;
    pending = pending.filter(([id, rule]) => {
      const value = evaluate(rule, known, dates);
      if (value === null) return true;
      result[id] = value;
      known[id] = value;
      progress = true;
      return false;
    });
  }
  return result;
}

/** One rule's value from what is known so far; null while its sources are missing. */
function evaluate(
  rule: ComputedValue,
  known: Record<string, string>,
  dates: Record<string, string>,
): string | null {
  if ("average" in rule) {
    const numbers = rule.average
      .map((source) => parseScore(known[source]))
      .filter((n): n is number => n !== null);
    if (numbers.length === 0) return null;
    const mean = numbers.reduce((sum, n) => sum + n, 0) / numbers.length;
    return formatScore(mean, rule.decimals ?? 1);
  }
  if ("sum" in rule) {
    const numbers = rule.sum
      .map((source) => parseScore(known[source]))
      .filter((n): n is number => n !== null);
    if (numbers.length === 0) return null;
    return formatScore(
      numbers.reduce((total, n) => total + n, 0),
      rule.decimals ?? 1,
    );
  }
  if ("upper" in rule) {
    const text = String(known[rule.upper] ?? "").trim();
    return text ? text.toLocaleUpperCase("id-ID") : null;
  }
  if ("months" in rule) {
    const [from, to] = rule.months.map(
      (id) => dates[id] || toIsoDate(String(known[id] ?? "")) || "",
    );
    const months = from && to ? monthsBetween(from, to) : null;
    return months === null ? null : String(months);
  }
  const score = parseScore(known[rule.predicate]);
  // Rounded to a whole score first, so 89,5 counts as 90 instead of falling between two ranges.
  return score === null ? null : getScorePredicate(Math.round(score)) || null;
}

/** Ids of the computed values, which are never asked for as Excel columns or inputs. */
export function computedIds(computed: Record<string, ComputedValue> | undefined): string[] {
  return Object.keys(computed ?? {});
}
