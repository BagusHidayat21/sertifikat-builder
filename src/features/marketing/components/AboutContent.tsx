import { Container } from "@/components/site/Container";
import { PageHeader } from "@/components/site/PageHeader";
import { getT } from "@/contexts/language/server";
import { aboutPrinciples, useCases } from "../content";
import { ClosingCta } from "./landing/ClosingCta";
import { SectionHeading } from "./landing/SectionHeading";

/** /about: why Certify exists, what it promises, and what it is used for. No invented numbers. */
export async function AboutContent() {
  const t = await getT();

  return (
    <>
      <PageHeader title={t("aboutPage.title")} lead={t("aboutPage.lead")} />

      <section aria-labelledby="about-why" className="py-20 lg:py-28">
        <Container className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
          <SectionHeading id="about-why" title={t("aboutPage.why.title")} />
          <div className="max-w-[62ch] space-y-5 text-lg leading-relaxed text-ink-soft">
            <p>{t("aboutPage.why.body1")}</p>
            <p>{t("aboutPage.why.body2")}</p>
          </div>
        </Container>
      </section>

      <section aria-labelledby="about-principles" className="border-t border-line py-20 lg:py-28">
        <Container>
          <SectionHeading
            id="about-principles"
            title={t("aboutPage.principles.title")}
            lead={t("aboutPage.principles.lead")}
          />
          <ul className="mt-14 grid gap-x-12 gap-y-10 md:grid-cols-3">
            {aboutPrinciples.map(({ icon: Icon, title, body }) => (
              <li key={title} className="border-t border-line pt-6">
                <Icon className="size-5 text-brand-strong" aria-hidden="true" />
                <h3 className="mt-4 text-lg font-semibold text-ink">{t(title)}</h3>
                <p className="mt-2 leading-relaxed text-ink-soft">{t(body)}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section aria-labelledby="about-uses" className="bg-surface py-20 lg:py-28">
        <Container className="grid gap-10 lg:grid-cols-2 lg:items-center lg:gap-20">
          <SectionHeading
            id="about-uses"
            title={t("aboutPage.uses.title")}
            lead={t("aboutPage.uses.lead")}
          />
          <ul className="flex flex-wrap gap-3">
            {useCases.map((useCase) => (
              <li
                key={useCase}
                className="rounded-full border border-line bg-paper px-4 py-2 font-medium text-ink"
              >
                {t(useCase)}
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <div className="pt-20 lg:pt-28">
        <ClosingCta />
      </div>
    </>
  );
}
