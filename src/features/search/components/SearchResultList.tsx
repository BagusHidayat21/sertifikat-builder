import { ChevronRight, FileImage } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Fragment } from "react";
import { getLanguage, getT } from "@/contexts/language/server";
import { checkPath, formatCertificateDate } from "@/features/verification";
import type { SearchResult } from "../types";
import { SearchPagination } from "./SearchPagination";

interface SearchResultListProps {
  term: string;
  results: SearchResult[];
  total: number;
  page: number;
  pageCount: number;
}

/** Results of a name or partial number search. Each row opens the certificate's check page. */
export async function SearchResultList({
  term,
  results,
  total,
  page,
  pageCount,
}: SearchResultListProps) {
  const [t, language] = await Promise.all([getT(), getLanguage()]);

  return (
    <section aria-labelledby="search-results" className="max-w-3xl">
      <h2 id="search-results" className="text-sm font-semibold text-ink-soft">
        {t(total === 1 ? "searchPage.results.countOne" : "searchPage.results.countMany", {
          count: total.toLocaleString(language === "id" ? "id-ID" : "en-GB"),
          term,
        })}
      </h2>

      <ul className="mt-4 divide-y divide-line border-y border-line">
        {results.map((result) => {
          const name = result.members?.name || result.name;
          const issued = formatCertificateDate(result.issue_date, language);
          const thumbnail = result.certificate_thumbnail_url || result.certificate_image_url;
          return (
            <li key={result.id}>
              <Link
                href={checkPath(result.certificate_no)}
                className="group -mx-3 flex items-center gap-4 rounded-lg px-3 py-4 transition-colors hover:bg-surface"
              >
                <div className="relative flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[3px] border border-line bg-surface">
                  {thumbnail ? (
                    <Image src={thumbnail} alt="" fill sizes="80px" className="object-contain" />
                  ) : (
                    <FileImage className="size-5 text-ink-soft" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="break-words font-semibold text-ink group-hover:text-brand-strong">
                    {name}
                  </p>
                  <p className="mt-0.5 break-words text-sm tabular-nums text-ink-soft">
                    <NumberWithBreaks value={result.certificate_no} />
                  </p>
                  {(issued || result.members?.organization) && (
                    <p className="mt-0.5 truncate text-sm text-ink-soft">
                      {[
                        issued && t("searchPage.results.issued", { date: issued }),
                        result.members?.organization,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  )}
                </div>
                <ChevronRight
                  className="size-5 shrink-0 text-ink-soft transition-transform motion-safe:group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </li>
          );
        })}
      </ul>

      <SearchPagination term={term} page={page} pageCount={pageCount} />
    </section>
  );
}

/** Lets a long number like SERKOM/UBIG/JWP/024/2026 wrap after a slash, never inside a part. */
function NumberWithBreaks({ value }: { value: string }) {
  return value.split("/").map((part, index) => (
    <Fragment key={index}>
      {index > 0 && (
        <>
          /<wbr />
        </>
      )}
      {part}
    </Fragment>
  ));
}
