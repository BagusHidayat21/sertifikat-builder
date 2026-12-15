import type { Route } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { getT } from "@/contexts/language/server";
import { cn } from "@/lib/utils";
import { getPageNumbers, pageCount, PAGE_SIZE, withParams } from "@/lib/utils/list-params";
import { JumpToPageForm, RowsPerPageSelect } from "./PaginationControls";

interface PaginationProps {
  /** Path of the list, without the query string. */
  path: string;
  page: number;
  total: number;
  /** Other query parameters to keep (search, filters). */
  params?: Record<string, string | undefined>;
  pageSize?: number;
}

const navButton =
  "inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-line bg-paper px-2.5 text-sm font-medium text-ink transition-colors hover:border-ink/30 hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-4";

const pagePill =
  "inline-flex h-9 min-w-[2.25rem] items-center justify-center rounded-lg border px-2.5 text-sm font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40";

const disabledStep = "pointer-events-none opacity-45";

/** Full pagination bar: range info, rows-per-page selector, First/Prev/numbers/Next/Last, and jump-to-page. */
export async function Pagination({
  path,
  page,
  total,
  params = {},
  pageSize = PAGE_SIZE,
}: PaginationProps) {
  const t = await getT();
  if (total === 0) return null;

  const pages = pageCount(total, pageSize);
  const safePage = Math.min(Math.max(1, page), pages);
  const from = Math.min((safePage - 1) * pageSize + 1, total);
  const to = Math.min(safePage * pageSize, total);
  const baseParams: Record<string, string | undefined> = {
    ...params,
    perPage: pageSize !== PAGE_SIZE ? String(pageSize) : undefined,
  };
  const href = (target: number) => `${path}${withParams(baseParams, { page: target })}` as Route;
  const pageNumbers = getPageNumbers(safePage, pages);
  const hasPrev = safePage > 1;
  const hasNext = safePage < pages;

  return (
    <nav
      aria-label={t("app.list.pagination")}
      className="flex flex-col gap-3 border-t border-line px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:justify-between"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-start sm:gap-4">
        <p className="text-sm tabular-nums text-ink-soft">
          {t("app.list.range", { from, to, total })}
        </p>
        <RowsPerPageSelect
          path={path}
          pageSize={pageSize}
          params={baseParams}
          label={t("app.list.rowsPerPage")}
          ariaLabel={t("app.list.rowsPerPageLabel")}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
        <div className="flex items-center gap-1">
          {hasPrev ? (
            <Link
              href={href(1)}
              className={cn(navButton, "px-2")}
              aria-label={t("app.list.first")}
              title={t("app.list.first")}
            >
              <ChevronsLeft aria-hidden="true" />
            </Link>
          ) : (
            <span
              className={cn(navButton, "px-2", disabledStep)}
              aria-disabled="true"
              aria-label={t("app.list.first")}
            >
              <ChevronsLeft aria-hidden="true" />
            </span>
          )}

          {hasPrev ? (
            <Link
              href={href(safePage - 1)}
              className={navButton}
              rel="prev"
              aria-label={t("app.list.prev")}
            >
              <ChevronLeft aria-hidden="true" />
              <span className="hidden md:inline">{t("app.list.prev")}</span>
            </Link>
          ) : (
            <span
              className={cn(navButton, disabledStep)}
              aria-disabled="true"
              aria-label={t("app.list.prev")}
            >
              <ChevronLeft aria-hidden="true" />
              <span className="hidden md:inline">{t("app.list.prev")}</span>
            </span>
          )}

          <div className="hidden items-center gap-1 sm:flex">
            {pageNumbers.map((item, idx) =>
              item === "ellipsis" ? (
                <span
                  key={`ellipsis-${idx}`}
                  aria-hidden="true"
                  className="inline-flex h-9 min-w-[2rem] items-center justify-center px-1 text-sm text-ink-soft"
                >
                  …
                </span>
              ) : item === safePage ? (
                <span
                  key={item}
                  aria-current="page"
                  className={cn(
                    pagePill,
                    "border-brand-strong bg-brand-strong font-semibold text-brand-on",
                  )}
                >
                  {item}
                </span>
              ) : (
                <Link
                  key={item}
                  href={href(item)}
                  className={cn(
                    pagePill,
                    "border-line bg-paper text-ink hover:border-ink/30 hover:bg-surface",
                  )}
                >
                  {item}
                </Link>
              ),
            )}
          </div>

          <span className="px-2 text-sm tabular-nums text-ink-soft sm:hidden">
            {safePage} / {pages}
          </span>

          {hasNext ? (
            <Link
              href={href(safePage + 1)}
              className={navButton}
              rel="next"
              aria-label={t("app.list.next")}
            >
              <span className="hidden md:inline">{t("app.list.next")}</span>
              <ChevronRight aria-hidden="true" />
            </Link>
          ) : (
            <span
              className={cn(navButton, disabledStep)}
              aria-disabled="true"
              aria-label={t("app.list.next")}
            >
              <span className="hidden md:inline">{t("app.list.next")}</span>
              <ChevronRight aria-hidden="true" />
            </span>
          )}

          {hasNext ? (
            <Link
              href={href(pages)}
              className={cn(navButton, "px-2")}
              aria-label={t("app.list.last")}
              title={t("app.list.last")}
            >
              <ChevronsRight aria-hidden="true" />
            </Link>
          ) : (
            <span
              className={cn(navButton, "px-2", disabledStep)}
              aria-disabled="true"
              aria-label={t("app.list.last")}
            >
              <ChevronsRight aria-hidden="true" />
            </span>
          )}
        </div>

        <JumpToPageForm
          path={path}
          page={safePage}
          pages={pages}
          params={baseParams}
          label={t("app.list.jumpToPage")}
          ariaLabel={t("app.list.jumpToPageLabel")}
          goLabel={t("app.list.go")}
        />
      </div>
    </nav>
  );
}
