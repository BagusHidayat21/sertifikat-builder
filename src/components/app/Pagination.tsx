import type { Route } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getT } from "@/contexts/language/server";
import { cn } from "@/lib/utils";
import { pageCount, PAGE_SIZE, withParams } from "@/lib/utils/list-params";

interface PaginationProps {
  /** Path of the list, without the query string. */
  path: string;
  page: number;
  total: number;
  /** Other query parameters to keep (search, filters). */
  params?: Record<string, string | undefined>;
  pageSize?: number;
}

const step =
  "inline-flex h-9 items-center gap-1 rounded-lg border border-line bg-paper px-3 text-sm font-medium text-ink transition-colors hover:bg-surface [&_svg]:size-4";

/** "21–40 of 132" and previous/next links. Plain links, so it works without JavaScript. */
export async function Pagination({
  path,
  page,
  total,
  params = {},
  pageSize = PAGE_SIZE,
}: PaginationProps) {
  const t = await getT();
  const pages = pageCount(total, pageSize);
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  // The path is the list's own route; only the query string changes.
  const href = (target: number) => `${path}${withParams(params, { page: target })}` as Route;

  return (
    <nav
      aria-label={t("app.list.pagination")}
      className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 sm:gap-3 sm:px-5"
    >
      <p className="text-sm text-ink-soft">{t("app.list.range", { from, to, total })}</p>
      <div className="flex items-center gap-2">
        {page > 1 ? (
          <Link href={href(page - 1)} className={step} rel="prev">
            <ChevronLeft aria-hidden="true" />
            {t("app.list.prev")}
          </Link>
        ) : (
          <span className={cn(step, "pointer-events-none opacity-50")} aria-disabled="true">
            <ChevronLeft aria-hidden="true" />
            {t("app.list.prev")}
          </span>
        )}
        <span className="px-1 text-sm tabular-nums text-ink-soft">
          {page} / {pages}
        </span>
        {page < pages ? (
          <Link href={href(page + 1)} className={step} rel="next">
            {t("app.list.next")}
            <ChevronRight aria-hidden="true" />
          </Link>
        ) : (
          <span className={cn(step, "pointer-events-none opacity-50")} aria-disabled="true">
            {t("app.list.next")}
            <ChevronRight aria-hidden="true" />
          </span>
        )}
      </div>
    </nav>
  );
}
