import type { Route } from "next";
import Link from "next/link";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";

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

/** Previous / next links under the results. Plain links: they work without JavaScript. */
export async function SearchPagination({ term, page, pageCount }: SearchPaginationProps) {
  if (pageCount <= 1) return null;
  const t = await getT();
  return (
    <nav
      aria-label={t("searchPage.pagination.label")}
      className="mt-6 flex flex-wrap items-center justify-between gap-2 sm:gap-4"
    >
      {page > 1 ? (
        <Link
          href={pageHref(term, page - 1)}
          rel="prev"
          className={buttonStyles({ variant: "secondary", size: "sm" })}
        >
          {t("searchPage.pagination.previous")}
        </Link>
      ) : (
        <span />
      )}
      <p className="text-xs text-ink-soft sm:text-sm">
        {t("searchPage.pagination.status", { page, pages: pageCount })}
      </p>
      {page < pageCount ? (
        <Link
          href={pageHref(term, page + 1)}
          rel="next"
          className={buttonStyles({ variant: "secondary", size: "sm" })}
        >
          {t("searchPage.pagination.next")}
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
