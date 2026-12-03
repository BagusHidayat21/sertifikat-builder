import Link from "next/link";
import { ScanSearch, Sparkles } from "lucide-react";
import { Container } from "@/components/site/Container";
import { PageHeader } from "@/components/site/PageHeader";
import { getT } from "@/contexts/language/server";
import { faqGroups } from "../content";
import { FaqBrowser } from "./FaqBrowser";

/** /faq: a search box, a card per group, every question, then where to go next. */
export async function FaqContent() {
  const t = await getT();

  const groups = faqGroups.map(({ id, icon: Icon, title, intro, items }) => ({
    id,
    title: t(title),
    intro: t(intro),
    count: t("faqPage.groupCount", { count: items.length }),
    icon: <Icon aria-hidden="true" />,
    items: items.map((item) => ({ question: t(item.question), answer: t(item.answer) })),
  }));

  const next = [
    {
      icon: ScanSearch,
      title: t("faqPage.more.check.title"),
      body: t("faqPage.more.check.body"),
      href: "/search" as const,
      link: t("site.nav.verify"),
    },
    {
      icon: Sparkles,
      title: t("faqPage.more.issue.title"),
      body: t("faqPage.more.issue.body"),
      href: "/daftar" as const,
      link: t("site.account.signUp"),
    },
  ];

  return (
    <>
      <PageHeader title={t("faqPage.title")} lead={t("faqPage.lead")} />

      <Container className="py-12 lg:py-16">
        <FaqBrowser
          groups={groups}
          labels={{
            search: t("faqPage.searchLabel"),
            placeholder: t("faqPage.searchPlaceholder"),
            clear: t("faqPage.searchClear"),
            groupsNav: t("faqPage.groupsNav"),
            count: t("faqPage.searchCount"),
            empty: t("faqPage.searchEmpty"),
          }}
        />
      </Container>

      <section aria-labelledby="faq-more" className="pb-20 pt-8 lg:pb-28 lg:pt-12">
        <Container>
          <div className="rounded-[28px] border border-line bg-surface p-6 sm:p-10 lg:p-12">
            <h2
              id="faq-more"
              className="font-display text-2xl font-bold text-ink sm:text-[1.75rem]"
            >
              {t("faqPage.more.title")}
            </h2>
            <ul className="mt-8 grid gap-4 md:grid-cols-2">
              {next.map(({ icon: Icon, title, body, href, link }) => (
                <li
                  key={href}
                  className="flex gap-4 rounded-2xl border border-line bg-paper p-5 sm:p-6"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand-strong">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-semibold text-ink">{title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-ink-soft">{body}</p>
                    <Link
                      href={href}
                      className="mt-3 inline-block text-sm font-semibold text-brand-strong underline-offset-4 hover:underline"
                    >
                      {link}
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>
    </>
  );
}
