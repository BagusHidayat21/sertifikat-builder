import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getT } from "@/contexts/language/server";
import {
  FindNumberGuide,
  parseSearchQuery,
  SearchAnswer,
  SearchHero,
  SearchMatchesList,
  type SearchQuery,
} from "@/features/search";
import { certificateVerifyCode, checkPath } from "@/features/verification";
import {
  getPublicCertificateByShortId,
  lookupPublicCertificates,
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

  // A pasted link or an exact check/certificate number opens the certificate right away.
  // When multiple organizations share the same human certificate_no, show a chooser list.
  let answer: ReactNode = null;
  if (query.kind === "shortLink") {
    const certificate = await getPublicCertificateByShortId(query.id);
    if (certificate) redirect(checkPath(certificateVerifyCode(certificate)));
    answer = <SearchMissAnswer query={query} />;
  } else if (query.kind === "checkLink" || query.kind === "text") {
    const term = query.kind === "text" ? query.term : query.certificateNo;
    const lookup = await lookupPublicCertificates(term);
    if (lookup.kind === "single") {
      redirect(checkPath(certificateVerifyCode(lookup.certificate)));
    }
    if (lookup.kind === "multiple") {
      answer = <SearchMatchesList term={term} certificates={lookup.certificates} />;
    } else {
      answer = <SearchMissAnswer query={query} />;
    }
  } else if (query.kind !== "empty") {
    answer = <SearchMissAnswer query={query} />;
  }

  return (
    <>
      <SearchHero defaultValue={raw.trim()} answer={answer} />
      <FindNumberGuide />
    </>
  );
}

/** Inline miss feedback rendered directly beneath the search capsule (null when query is empty). */
async function SearchMissAnswer({ query }: { query: SearchQuery }) {
  const t = await getT();

  switch (query.kind) {
    case "empty":
      return null;
    case "tooShort":
      return (
        <SearchAnswer
          title={t("searchPage.tooShort.title")}
          text={t("searchPage.tooShort.text")}
          term={query.term}
        />
      );
    case "checkLink":
      return (
        <SearchAnswer
          title={t("searchPage.linkNotFound.title")}
          text={t("searchPage.linkNotFound.text")}
          term={query.certificateNo}
        />
      );
    case "shortLink":
      return (
        <SearchAnswer
          title={t("searchPage.linkNotFound.title")}
          text={t("searchPage.linkNotFound.text")}
          term={query.id}
        />
      );
    case "text": {
      if (!/\d/.test(query.term)) {
        return (
          <SearchAnswer
            title={t("searchPage.nameDisabled.title")}
            text={t("searchPage.nameDisabled.text")}
            term={query.term}
          />
        );
      }
      return (
        <SearchAnswer
          title={t("searchPage.noExact.title", { term: query.term })}
          text={t("searchPage.noExact.text")}
          term={query.term}
        />
      );
    }
  }
}
