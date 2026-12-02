import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Container } from "@/components/site/Container";
import { PageHeader } from "@/components/site/PageHeader";
import { getT } from "@/contexts/language/server";
import { VerifyForm } from "@/features/marketing";
import {
  parsePage,
  parseSearchQuery,
  SEARCH_PAGE_SIZE,
  SearchResultList,
  SearchTips,
} from "@/features/search";
import { searchPublicCertificates } from "@/features/search/server";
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
    // Result pages list people's names: only the empty search page may be indexed.
    robots: firstValue(q) ? { index: false, follow: false } : undefined,
  };
}

export default async function SearchPage({ searchParams }: Props) {
  const t = await getT();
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
      <PageHeader title={t("searchPage.title")} lead={t("searchPage.lead")}>
        <div className="mt-8 max-w-xl">
          <VerifyForm
            defaultValue={raw.trim()}
            labels={{
              label: t("searchPage.formLabel"),
              placeholder: t("searchPage.placeholder"),
              submit: t("landing.verify.submit"),
            }}
          />
        </div>
      </PageHeader>
      <Container className="py-12 lg:py-16">
        <SearchBody query={query} page={parsePage(params.page)} />
      </Container>
    </>
  );
}

async function SearchBody({
  query,
  page,
}: {
  query: ReturnType<typeof parseSearchQuery>;
  page: number;
}) {
  const t = await getT();
  switch (query.kind) {
    case "empty":
      return <SearchTips />;
    case "tooShort":
      return (
        <SearchTips
          title={t("searchPage.tooShort.title")}
          description={t("searchPage.tooShort.text")}
        />
      );
    case "checkLink":
    case "shortLink":
      return (
        <SearchTips
          title={t("searchPage.linkNotFound.title")}
          description={t("searchPage.linkNotFound.text")}
        />
      );
    case "text": {
      if (!query.partialAllowed) {
        return (
          <SearchTips
            title={t("searchPage.noExact.title", { term: query.term })}
            description={t("searchPage.noExact.text")}
          />
        );
      }
      const { results, total } = await searchPublicCertificates(query.term, page);
      if (results.length === 0) {
        return (
          <SearchTips
            title={t("searchPage.noResults.title", { term: query.term })}
            description={t("searchPage.noResults.text")}
          />
        );
      }
      return (
        <SearchResultList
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
