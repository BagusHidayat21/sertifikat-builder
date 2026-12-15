/** Search and paging of the dashboard's lists, read from the URL (?q=…&page=…&perPage=…). */

export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;
export type PageSizeOption = (typeof PAGE_SIZE_OPTIONS)[number];
export const PAGE_SIZE: PageSizeOption = 25;

export interface ListParams {
  /** Trimmed search text, at most 100 characters; "" when there is none. */
  q: string;
  /** 1-based page number. */
  page: number;
  /** Rows per page (one of PAGE_SIZE_OPTIONS). */
  perPage: PageSizeOption;
}

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

function parsePerPage(raw: string): PageSizeOption {
  const parsed = Number.parseInt(raw, 10);
  return (PAGE_SIZE_OPTIONS as readonly number[]).includes(parsed)
    ? (parsed as PageSizeOption)
    : PAGE_SIZE;
}

/** Reads `q`, `page` and `perPage` from Next's `searchParams`, ignoring anything malformed. */
export function readListParams(params: Record<string, string | string[] | undefined>): ListParams {
  const q = first(params.q).trim().slice(0, 100);
  const page = Number.parseInt(first(params.page), 10);
  const perPage = parsePerPage(first(params.perPage));
  return {
    q,
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 10_000) : 1,
    perPage,
  };
}

/** Row range for Supabase's `.range(from, to)` (inclusive). */
export function pageRange(page: number, size: number = PAGE_SIZE): { from: number; to: number } {
  const from = (page - 1) * size;
  return { from, to: from + size - 1 };
}

/** Number of pages for `total` rows (at least 1). */
export function pageCount(total: number, size: number = PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / size));
}

/**
 * Clickable page numbers with `"ellipsis"` gaps for large page counts.
 * Shows every page when `totalPages <= 7`, otherwise keeps `1`, `totalPages`,
 * and `current ± 1` visible without ever replacing a single missing page with `"ellipsis"`.
 */
export function getPageNumbers(current: number, totalPages: number): (number | "ellipsis")[] {
  const pages = Math.max(1, Math.trunc(totalPages) || 1);
  if (pages <= 7) {
    return Array.from({ length: pages }, (_, i) => i + 1);
  }
  const safe = Math.min(Math.max(1, Math.trunc(current) || 1), pages);
  const start = Math.max(2, safe - 1);
  const end = Math.min(pages - 1, safe + 1);
  const result: (number | "ellipsis")[] = [1];

  if (start - 1 === 2) {
    result.push(2);
  } else if (start - 1 > 2) {
    result.push("ellipsis");
  }

  for (let p = start; p <= end; p++) {
    result.push(p);
  }

  if (pages - end === 2) {
    result.push(pages - 1);
  } else if (pages - end > 2) {
    result.push("ellipsis");
  }

  result.push(pages);
  return result;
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
    if (value === undefined || value === "") continue;
    const str = String(value);
    if (key === "page" && str === "1") continue;
    if (key === "perPage" && str === String(PAGE_SIZE)) continue;
    params.set(key, str);
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}
