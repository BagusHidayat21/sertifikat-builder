import type { Route } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { getT } from "@/contexts/language/server";
import { cn } from "@/lib/utils";
import { getPageNumbers, pageCount, PAGE_SIZE, withParams } from "@/lib/utils/list-params";
import { PageSelect, RowsPerPageSelect } from "./PaginationControls";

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
  "inline-flex h-8 min-w-[1.875rem] items-center justify-center gap-1 rounded-lg border border-line bg-paper px-1.5 text-xs font-medium text-ink transition-colors hover:border-ink/30 hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-3.5";

const pagePill =
  "inline-flex h-8 min-w-[2rem] items-center justify-center rounded-lg border px-2 text-xs font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40";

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
      className="border-t border-line px-3 py-2.5 sm:px-4"
    >
      {/* Mobile: single neat row using dropdowns only (no page number input). */}
      <div className="flex items-center justify-between gap-2 sm:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <RowsPerPageSelect
            compact
            path={path}
            pageSize={pageSize}
            params={baseParams}
            label={t("app.list.rowsPerPage")}
            ariaLabel={t("app.list.rowsPerPageLabel")}
          />
          <span className="hidden truncate text-xs tabular-nums text-ink-soft min-[380px]:inline">
            {from}–{to} / {total}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {hasPrev ? (
            <Link
              href={href(safePage - 1)}
              className={navButton}
              rel="prev"
              aria-label={t("app.list.prev")}
              title={t("app.list.prev")}
            >
              <ChevronLeft aria-hidden="true" />
            </Link>
          ) : (
            <span
              className={cn(navButton, disabledStep)}
              aria-disabled="true"
              aria-label={t("app.list.prev")}
            >
              <ChevronLeft aria-hidden="true" />
            </span>
          )}

          <PageSelect
            path={path}
            page={safePage}
            pages={pages}
            params={baseParams}
            ariaLabel={t("app.list.jumpToPageLabel")}
            showTotal
          />

          {hasNext ? (
            <Link
              href={href(safePage + 1)}
              className={navButton}
              rel="next"
              aria-label={t("app.list.next")}
              title={t("app.list.next")}
            >
              <ChevronRight aria-hidden="true" />
            </Link>
          ) : (
            <span
              className={cn(navButton, disabledStep)}
              aria-disabled="true"
              aria-label={t("app.list.next")}
            >
              <ChevronRight aria-hidden="true" />
            </span>
          )}
        </div>
      </div>

      {/* Tablet / Desktop */}
      <div className="hidden sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-2 lg:flex-nowrap lg:gap-3">
        <div className="flex items-center gap-3">
          <p className="text-xs tabular-nums text-ink-soft">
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

        <div className="flex items-center gap-2 lg:gap-3">
          <div className="flex items-center gap-1">
            {hasPrev ? (
              <Link
                href={href(1)}
                className={navButton}
                aria-label={t("app.list.first")}
                title={t("app.list.first")}
              >
                <ChevronsLeft aria-hidden="true" />
              </Link>
            ) : (
              <span
                className={cn(navButton, disabledStep)}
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
                title={t("app.list.prev")}
              >
                <ChevronLeft aria-hidden="true" />
                <span className="hidden 2xl:inline">{t("app.list.prev")}</span>
              </Link>
            ) : (
              <span
                className={cn(navButton, disabledStep)}
                aria-disabled="true"
                aria-label={t("app.list.prev")}
              >
                <ChevronLeft aria-hidden="true" />
                <span className="hidden 2xl:inline">{t("app.list.prev")}</span>
              </span>
            )}

            <div className="flex items-center gap-1">
              {pageNumbers.map((item, idx) =>
                item === "ellipsis" ? (
                  <span
                    key={`ellipsis-${idx}`}
                    aria-hidden="true"
                    className="inline-flex h-8 min-w-[1.5rem] items-center justify-center px-0.5 text-xs text-ink-soft"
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

            {hasNext ? (
              <Link
                href={href(safePage + 1)}
                className={navButton}
                rel="next"
                aria-label={t("app.list.next")}
                title={t("app.list.next")}
              >
                <span className="hidden 2xl:inline">{t("app.list.next")}</span>
                <ChevronRight aria-hidden="true" />
              </Link>
            ) : (
              <span
                className={cn(navButton, disabledStep)}
                aria-disabled="true"
                aria-label={t("app.list.next")}
              >
                <span className="hidden 2xl:inline">{t("app.list.next")}</span>
                <ChevronRight aria-hidden="true" />
              </span>
            )}

            {hasNext ? (
              <Link
                href={href(pages)}
                className={navButton}
                aria-label={t("app.list.last")}
                title={t("app.list.last")}
              >
                <ChevronsRight aria-hidden="true" />
              </Link>
            ) : (
              <span
                className={cn(navButton, disabledStep)}
                aria-disabled="true"
                aria-label={t("app.list.last")}
              >
                <ChevronsRight aria-hidden="true" />
              </span>
            )}
          </div>

          <PageSelect
            path={path}
            page={safePage}
            pages={pages}
            params={baseParams}
            label={t("app.list.jumpToPage")}
            ariaLabel={t("app.list.jumpToPageLabel")}
          />
        </div>
      </div>
    </nav>
  );
}
