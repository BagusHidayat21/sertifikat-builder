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
      className="grid grid-cols-1 gap-2.5 border-t border-line px-4 py-3 sm:grid-cols-2 sm:items-center sm:gap-y-3 sm:px-5 xl:flex xl:items-center xl:justify-between xl:gap-4"
    >
      <p className="order-3 text-center text-xs tabular-nums text-ink-soft sm:order-1 sm:text-left sm:text-sm xl:order-1">
        {t("app.list.range", { from, to, total })}
      </p>

      <div className="order-1 flex w-full items-center justify-between gap-1 sm:order-3 sm:col-span-2 sm:justify-center xl:order-2 xl:col-span-1 xl:w-auto">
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
              className={cn(navButton, "px-2 sm:px-2.5")}
              rel="prev"
              aria-label={t("app.list.prev")}
              title={t("app.list.prev")}
            >
              <ChevronLeft aria-hidden="true" />
              <span className="hidden 2xl:inline">{t("app.list.prev")}</span>
            </Link>
          ) : (
            <span
              className={cn(navButton, "px-2 sm:px-2.5", disabledStep)}
              aria-disabled="true"
              aria-label={t("app.list.prev")}
            >
              <ChevronLeft aria-hidden="true" />
              <span className="hidden 2xl:inline">{t("app.list.prev")}</span>
            </span>
          )}
        </div>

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

        <span className="flex-1 text-center text-sm font-medium tabular-nums text-ink-soft sm:hidden">
          {safePage} / {pages}
        </span>

        <div className="flex items-center gap-1">
          {hasNext ? (
            <Link
              href={href(safePage + 1)}
              className={cn(navButton, "px-2 sm:px-2.5")}
              rel="next"
              aria-label={t("app.list.next")}
              title={t("app.list.next")}
            >
              <span className="hidden 2xl:inline">{t("app.list.next")}</span>
              <ChevronRight aria-hidden="true" />
            </Link>
          ) : (
            <span
              className={cn(navButton, "px-2 sm:px-2.5", disabledStep)}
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
      </div>

      <div className="order-2 flex w-full items-center justify-between gap-2 sm:order-2 sm:w-auto sm:justify-end sm:gap-3 xl:order-3">
        <RowsPerPageSelect
          path={path}
          pageSize={pageSize}
          params={baseParams}
          label={t("app.list.rowsPerPage")}
          ariaLabel={t("app.list.rowsPerPageLabel")}
        />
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
