import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Container } from "@/components/site/Container";
import { getT } from "@/contexts/language/server";
import {
  FindNumberGuide,
  parsePage,
  parseSearchQuery,
  SEARCH_PAGE_SIZE,
  SearchAnswer,
  SearchHero,
  type SearchQuery,
  SearchResults,
} from "@/features/search";
import { searchPublicCertificatesByName } from "@/features/search/server";
import { checkPath } from "@/features/verification";
import {
  getPublicCertificate,
  getPublicCertificateByShortId,
} from "@/features/verification/server";

type Props = PageProps<"/search">;

function firstValue(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const t = await getT();
  const { q } = await searchParams;
  return {
    title: t("searchPage.metaTitle"),
    description: t("searchPage.metaDescription"),
    alternates: { canonical: "/search" },
    // Result pages show people's names: only the empty search page may be indexed.
    robots: firstValue(q) ? { index: false, follow: false } : undefined,
  };
}

export default async function SearchPage({ searchParams }: Props) {
  const params = await searchParams;
  const raw = firstValue(params.q);
  const query = parseSearchQuery(raw);

  // A pasted link or an exact certificate number opens the certificate right away.
  if (query.kind === "checkLink" || query.kind === "shortLink" || query.kind === "text") {
    const certificate =
      query.kind === "shortLink"
        ? await getPublicCertificateByShortId(query.id)
        : await getPublicCertificate(query.kind === "text" ? query.term : query.certificateNo);
    if (certificate) redirect(checkPath(certificate.certificate_no));
  }

  return (
    <>
      <SearchHero defaultValue={raw.trim()} />
      <Container className="py-14 lg:py-20">
        <SearchBody query={query} page={parsePage(params.page)} />
      </Container>
    </>
  );
}

/** Below the search field: the guide, an answer for a miss, or the results. */
async function SearchBody({ query, page }: { query: SearchQuery; page: number }) {
  const t = await getT();
  const miss = (title: string, text: string, term: string) => (
    <>
      <SearchAnswer title={title} text={text} term={term} />
      <div className="mt-16 border-t border-line pt-14 lg:mt-20 lg:pt-20">
        <FindNumberGuide />
      </div>
    </>
  );

  switch (query.kind) {
    case "empty":
      return <FindNumberGuide />;
    case "tooShort":
      return miss(t("searchPage.tooShort.title"), t("searchPage.tooShort.text"), query.term);
    case "checkLink":
      return miss(
        t("searchPage.linkNotFound.title"),
        t("searchPage.linkNotFound.text"),
        query.certificateNo,
      );
    case "shortLink":
      return miss(t("searchPage.linkNotFound.title"), t("searchPage.linkNotFound.text"), query.id);
    case "text": {
      if (!query.nameAllowed) {
        return miss(
          t("searchPage.noExact.title", { term: query.term }),
          t("searchPage.noExact.text"),
          query.term,
        );
      }
      const { results, total } = await searchPublicCertificatesByName(query.term, page);
      if (results.length === 0) {
        return miss(
          t("searchPage.noResults.title", { term: query.term }),
          t("searchPage.noResults.text"),
          query.term,
        );
      }
      return (
        <SearchResults
          term={query.term}
          results={results}
          total={total}
          page={page}
          pageCount={Math.ceil(total / SEARCH_PAGE_SIZE)}
        />
      );
    }
  }
}
