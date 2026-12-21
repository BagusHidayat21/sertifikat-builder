import { getLanguage, getT } from "@/contexts/language/server";
import { formatCertificateDate, isCertificateExpired } from "@/features/verification";
import { formatNumber } from "@/lib/i18n/format";
import type { SearchResult } from "../types";
import { SearchPagination } from "./SearchPagination";
import { SearchResultCard } from "./SearchResultCard";

interface SearchResultsProps {
  term: string;
  results: SearchResult[];
  total: number;
  page: number;
  pageCount: number;
}

/** Certificates issued to the name searched for, as cards. */
export async function SearchResults({ term, results, total, page, pageCount }: SearchResultsProps) {
  const [t, language] = await Promise.all([getT(), getLanguage()]);
  const labels = {
    valid: t("searchPage.results.valid"),
    expired: t("searchPage.results.expired"),
    open: t("searchPage.results.open"),
  };

  return (
    <section aria-labelledby="search-results" className="mx-auto max-w-3xl">
      <h2 id="search-results" className="text-2xl font-bold text-ink">
        {t(total === 1 ? "searchPage.results.countOne" : "searchPage.results.countMany", {
          count: formatNumber(total, language),
          term,
        })}
      </h2>
      <p className="mt-2 text-ink-soft">{t("searchPage.results.lead")}</p>

      <ul className="mt-6 space-y-3">
        {results.map((result) => {
          const issued = formatCertificateDate(result.issue_date, language);
          return (
            <li key={result.id}>
              <SearchResultCard
                labels={labels}
                result={{
                  certificateNo: result.certificate_no,
                  recipient: result.members?.name || result.name,
                  type: result.category || result.templates?.category || null,
                  issued: issued && t("searchPage.results.issued", { date: issued }),
                  expired: isCertificateExpired(result.expired_date),
                  thumbnail: result.certificate_thumbnail_url || result.certificate_image_url,
                  portrait: result.templates?.orientation === "portrait",
                }}
              />
            </li>
          );
        })}
      </ul>

      <SearchPagination term={term} page={page} pageCount={pageCount} />
    </section>
  );
}
