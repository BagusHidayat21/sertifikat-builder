/**
 * Pure helpers for the public certificate search (/search). No React, no Supabase.
 */

/** Results per page. */
export const SEARCH_PAGE_SIZE = 12;

/** Longest search text we accept; longer input is cut. */
const MAX_LENGTH = 100;

/** Letters needed for a partial search, so a few digits cannot list everyone's certificates. */
const MIN_LETTERS = 3;

export type SearchQuery =
  | { kind: "empty" }
  /** Too short or too few letters for a partial search (an exact number still works). */
  | { kind: "tooShort"; term: string }
  /** A pasted check link: /cek/<number>. */
  | { kind: "checkLink"; certificateNo: string }
  /** A pasted short link: /c/<id>. */
  | { kind: "shortLink"; id: string }
  | { kind: "text"; term: string; partialAllowed: boolean };

/**
 * Cleans text for a PostgREST `or=(…ilike…)` filter: drops the characters that have a meaning
 * there (`,` `(` `)` `"` `\`) and the LIKE wildcards (`%` `_` `*`), collapses spaces.
 */
export function sanitizeSearchTerm(raw: string): string {
  return raw
    .replace(/[%_*,()"'\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_LENGTH);
}

/** Works out what the visitor typed or pasted into the search box. */
export function parseSearchQuery(raw: string | null | undefined): SearchQuery {
  const input = (raw ?? "").trim().slice(0, 300);
  if (!input) return { kind: "empty" };

  const check = input.match(/(?:^|\/)cek\/(.+?)\/?(?:[?#].*)?$/i);
  if (check) return { kind: "checkLink", certificateNo: safeDecode(check[1]) };
  const old = input.match(/(?:^|\/)certificate\/([^/?#]+)/i);
  if (old) return { kind: "checkLink", certificateNo: safeDecode(old[1]) };
  const short = input.match(/(?:^|\/)c\/(?:redirect\/)?([A-Za-z0-9-]{6,36})\/?(?:[?#].*)?$/);
  if (short) return { kind: "shortLink", id: short[1] };

  const term = input.replace(/\s+/g, " ").slice(0, MAX_LENGTH);
  const letters = (term.match(/\p{L}/gu) ?? []).length;
  const partialAllowed = term.length >= 3 && letters >= MIN_LETTERS;
  // Something like a certificate number (has a digit) may still match exactly.
  if (!partialAllowed && !/\d/.test(term)) return { kind: "tooShort", term };
  return { kind: "text", term, partialAllowed };
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Page number from ?page=, at least 1. */
export function parsePage(raw: string | string[] | undefined): number {
  const value = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(value) && value > 0 ? Math.min(value, 1000) : 1;
}
