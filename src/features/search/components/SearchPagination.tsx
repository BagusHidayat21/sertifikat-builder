import type { Route } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";
import { cn } from "@/lib/utils";
import { getPageNumbers } from "@/lib/utils/list-params";

interface SearchPaginationProps {
  term: string;
  page: number;
  pageCount: number;
}

function pageHref(term: string, page: number): Route {
  const params = new URLSearchParams({ q: term });
  if (page > 1) params.set("page", String(page));
  return `/search?${params.toString()}` as Route;
}

const pill =
  "inline-flex h-9 min-w-[2.25rem] items-center justify-center rounded-[10px] border px-2.5 text-sm font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40";

/** First / previous / page numbers / next / last links under the results. Works without JavaScript. */
export async function SearchPagination({ term, page, pageCount }: SearchPaginationProps) {
  if (pageCount <= 1) return null;
  const t = await getT();
  const safePage = Math.min(Math.max(1, page), pageCount);
  const pageNumbers = getPageNumbers(safePage, pageCount);
  const hasPrev = safePage > 1;
  const hasNext = safePage < pageCount;
  const stepClass = buttonStyles({ variant: "secondary", size: "sm" });
  const disabledClass = cn(stepClass, "pointer-events-none opacity-45");

  return (
    <nav
      aria-label={t("searchPage.pagination.label")}
      className="mt-6 flex flex-col items-center gap-2.5 border-t border-line pt-4 sm:flex-row sm:justify-between"
    >
      <p className="order-2 text-xs tabular-nums text-ink-soft sm:order-1 sm:text-sm">
        {t("searchPage.pagination.status", { page: safePage, pages: pageCount })}
      </p>

      <div className="order-1 flex w-full items-center justify-between gap-1 sm:order-2 sm:w-auto sm:justify-end">
        <div className="flex items-center gap-1">
          {hasPrev ? (
            <Link
              href={pageHref(term, 1)}
              className={cn(stepClass, "px-2")}
              aria-label={t("app.list.first")}
              title={t("app.list.first")}
            >
              <ChevronsLeft aria-hidden="true" />
            </Link>
          ) : (
            <span
              className={cn(disabledClass, "px-2")}
              aria-disabled="true"
              aria-label={t("app.list.first")}
            >
              <ChevronsLeft aria-hidden="true" />
            </span>
          )}

          {hasPrev ? (
            <Link
              href={pageHref(term, safePage - 1)}
              rel="prev"
              className={cn(stepClass, "px-2.5")}
            >
              <ChevronLeft aria-hidden="true" />
              <span className="hidden md:inline">{t("searchPage.pagination.previous")}</span>
            </Link>
          ) : (
            <span
              className={cn(disabledClass, "px-2.5")}
              aria-disabled="true"
              aria-label={t("searchPage.pagination.previous")}
            >
              <ChevronLeft aria-hidden="true" />
              <span className="hidden md:inline">{t("searchPage.pagination.previous")}</span>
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
                  pill,
                  "border-brand-strong bg-brand-strong font-semibold text-brand-on",
                )}
              >
                {item}
              </span>
            ) : (
              <Link
                key={item}
                href={pageHref(term, item)}
                className={cn(
                  pill,
                  "border-line bg-paper text-ink hover:border-ink/30 hover:bg-surface",
                )}
              >
                {item}
              </Link>
            ),
          )}
        </div>

        <span className="flex-1 text-center text-sm font-medium tabular-nums text-ink-soft sm:hidden">
          {safePage} / {pageCount}
        </span>

        <div className="flex items-center gap-1">
          {hasNext ? (
            <Link
              href={pageHref(term, safePage + 1)}
              rel="next"
              className={cn(stepClass, "px-2.5")}
            >
              <span className="hidden md:inline">{t("searchPage.pagination.next")}</span>
              <ChevronRight aria-hidden="true" />
            </Link>
          ) : (
            <span
              className={cn(disabledClass, "px-2.5")}
              aria-disabled="true"
              aria-label={t("searchPage.pagination.next")}
            >
              <span className="hidden md:inline">{t("searchPage.pagination.next")}</span>
              <ChevronRight aria-hidden="true" />
            </span>
          )}

          {hasNext ? (
            <Link
              href={pageHref(term, pageCount)}
              className={cn(stepClass, "px-2")}
              aria-label={t("app.list.last")}
              title={t("app.list.last")}
            >
              <ChevronsRight aria-hidden="true" />
            </Link>
          ) : (
            <span
              className={cn(disabledClass, "px-2")}
              aria-disabled="true"
              aria-label={t("app.list.last")}
            >
              <ChevronsRight aria-hidden="true" />
            </span>
          )}
        </div>
      </div>
    </nav>
  );
}
