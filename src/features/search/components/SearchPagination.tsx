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
  "inline-flex h-8 min-w-[2rem] items-center justify-center rounded-lg border px-2 text-xs font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40";

/** First / previous / page numbers / next / last links under the results. Works without JavaScript. */
export async function SearchPagination({ term, page, pageCount }: SearchPaginationProps) {
  if (pageCount <= 1) return null;
  const t = await getT();
  const safePage = Math.min(Math.max(1, page), pageCount);
  const pageNumbers = getPageNumbers(safePage, pageCount);
  const hasPrev = safePage > 1;
  const hasNext = safePage < pageCount;
  const stepClass = buttonStyles({
    variant: "secondary",
    size: "sm",
    className: "h-8 min-w-[1.875rem] px-2 text-xs [&_svg]:size-3.5",
  });
  const disabledClass = cn(stepClass, "pointer-events-none opacity-45");

  return (
    <nav
      aria-label={t("searchPage.pagination.label")}
      className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3"
    >
      <p className="text-xs tabular-nums text-ink-soft">
        {t("searchPage.pagination.status", { page: safePage, pages: pageCount })}
      </p>

      <div className="flex items-center gap-1">
        {hasPrev ? (
          <Link
            href={pageHref(term, 1)}
            className={stepClass}
            aria-label={t("app.list.first")}
            title={t("app.list.first")}
          >
            <ChevronsLeft aria-hidden="true" />
          </Link>
        ) : (
          <span className={disabledClass} aria-disabled="true" aria-label={t("app.list.first")}>
            <ChevronsLeft aria-hidden="true" />
          </span>
        )}

        {hasPrev ? (
          <Link href={pageHref(term, safePage - 1)} rel="prev" className={stepClass}>
            <ChevronLeft aria-hidden="true" />
            <span className="hidden md:inline">{t("searchPage.pagination.previous")}</span>
          </Link>
        ) : (
          <span
            className={disabledClass}
            aria-disabled="true"
            aria-label={t("searchPage.pagination.previous")}
          >
            <ChevronLeft aria-hidden="true" />
            <span className="hidden md:inline">{t("searchPage.pagination.previous")}</span>
          </span>
        )}

        <div className="hidden items-center gap-1 sm:flex">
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

        <span className="px-1.5 text-xs font-medium tabular-nums text-ink-soft sm:hidden">
          {safePage} / {pageCount}
        </span>

        {hasNext ? (
          <Link href={pageHref(term, safePage + 1)} rel="next" className={stepClass}>
            <span className="hidden md:inline">{t("searchPage.pagination.next")}</span>
            <ChevronRight aria-hidden="true" />
          </Link>
        ) : (
          <span
            className={disabledClass}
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
            className={stepClass}
            aria-label={t("app.list.last")}
            title={t("app.list.last")}
          >
            <ChevronsRight aria-hidden="true" />
          </Link>
        ) : (
          <span className={disabledClass} aria-disabled="true" aria-label={t("app.list.last")}>
            <ChevronsRight aria-hidden="true" />
          </span>
        )}
      </div>
    </nav>
  );
}
