import { Container } from "@/components/site/Container";
import { PageHeader } from "@/components/site/PageHeader";
import { getT } from "@/contexts/language/server";
import { faqGroups } from "../content";
import { FaqList } from "./FaqList";
import { ClosingCta } from "./landing/ClosingCta";

/** /faq: every question, grouped by who asks it. Groups and questions live in content.ts. */
export async function FaqContent() {
  const t = await getT();

  return (
    <>
      <PageHeader title={t("faqPage.title")} lead={t("faqPage.lead")} />

      <Container className="grid gap-10 py-14 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-16 lg:py-24">
        <nav
          aria-label={t("faqPage.groupsNav")}
          className="lg:sticky lg:top-[calc(var(--site-header-height)+2rem)] lg:self-start"
        >
          <ul className="flex flex-wrap gap-2 lg:flex-col lg:gap-1">
            {faqGroups.map((group) => (
              <li key={group.id}>
                <a
                  href={`#${group.id}`}
                  className="inline-flex rounded-full border border-line px-3.5 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-surface lg:w-full lg:rounded-[10px] lg:border-transparent lg:px-3 lg:py-2"
                >
                  {t(group.title)}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="space-y-14 lg:space-y-20">
          {faqGroups.map((group) => (
            <section
              key={group.id}
              id={group.id}
              aria-labelledby={`${group.id}-title`}
              className="scroll-mt-8"
            >
              <h2 id={`${group.id}-title`} className="font-display text-2xl font-bold text-ink">
                {t(group.title)}
              </h2>
              <div className="mt-6">
                <FaqList
                  items={group.items.map((item) => ({
                    question: t(item.question),
                    answer: t(item.answer),
                  }))}
                />
              </div>
            </section>
          ))}
        </div>
      </Container>

      <ClosingCta />
    </>
  );
}
