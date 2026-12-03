/** Search and paging of the dashboard's lists, read from the URL (?q=…&page=…). */

export const PAGE_SIZE = 20;

export interface ListParams {
  /** Trimmed search text, at most 100 characters; "" when there is none. */
  q: string;
  /** 1-based page number. */
  page: number;
}

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/** Reads `q` and `page` from Next's `searchParams`, ignoring anything malformed. */
export function readListParams(params: Record<string, string | string[] | undefined>): ListParams {
  const q = first(params.q).trim().slice(0, 100);
  const page = Number.parseInt(first(params.page), 10);
  return { q, page: Number.isFinite(page) && page > 0 ? Math.min(page, 10_000) : 1 };
}

/** Row range for Supabase's `.range(from, to)` (inclusive). */
export function pageRange(page: number, size = PAGE_SIZE): { from: number; to: number } {
  const from = (page - 1) * size;
  return { from, to: from + size - 1 };
}

/** Number of pages for `total` rows (at least 1). */
export function pageCount(total: number, size = PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / size));
}

/**
 * Search text safe inside a PostgREST `or=(…)` filter: characters that end or split the filter
 * (`,` `(` `)`) and LIKE wildcards are replaced by spaces.
 */
export function searchPattern(q: string): string | null {
  const clean = q
    .replace(/[,()%*\\_:"]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return clean ? `%${clean}%` : null;
}

/** The query string for another page, keeping the other parameters. */
export function withParams(
  current: Record<string, string | undefined>,
  changes: Record<string, string | number | undefined>,
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...current, ...changes })) {
    if (value !== undefined && value !== "" && !(key === "page" && String(value) === "1")) {
      params.set(key, String(value));
    }
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}
