/**
 * Pure helpers for the public certificate search (/search). No React, no Supabase.
 */

/** Results per page. */
export const SEARCH_PAGE_SIZE = 12;

/** Longest search text we accept; longer input is cut. */
const MAX_LENGTH = 100;

/** Letters needed before text is treated as a recipient's name. */
const MIN_NAME_LETTERS = 3;

export type SearchQuery =
  | { kind: "empty" }
  /** Too few letters for a name and no digits for a number. */
  | { kind: "tooShort"; term: string }
  /** A pasted check link: /cek/<number>. */
  | { kind: "checkLink"; certificateNo: string }
  /** A pasted short link: /c/<id>. */
  | { kind: "shortLink"; id: string }
  /**
   * Typed text. It is always tried as an exact certificate number; when it has enough letters it is
   * also looked up as a recipient's full name.
   */
  | { kind: "text"; term: string; nameAllowed: boolean };

/**
 * Value for an exact, case-insensitive name match (PostgREST `ilike` without wildcards). Drops the
 * LIKE wildcards (`%` `_`, and `*` which PostgREST reads as `%`) and backslashes, so a search can
 * never turn into "everyone whose name contains…", and collapses spaces.
 */
export function nameFilterValue(raw: string): string {
  return raw
    .replace(/[%_*\\]/g, "")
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
  const nameAllowed = letters >= MIN_NAME_LETTERS;
  // Something like a certificate number (has a digit) may still match exactly.
  if (!nameAllowed && !/\d/.test(term)) return { kind: "tooShort", term };
  return { kind: "text", term, nameAllowed };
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
