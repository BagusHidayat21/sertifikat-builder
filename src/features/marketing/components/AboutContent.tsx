import Link from "next/link";
import { Container } from "@/components/site/Container";
import { getT } from "@/contexts/language/server";
import { aboutPrinciples, audiences } from "../content";
import { AboutHero } from "./about/AboutHero";
import { AboutStory } from "./about/AboutStory";
import { ClosingCta } from "./landing/ClosingCta";
import { SectionHeading } from "./landing/SectionHeading";

/** /about: belief, mission, the problem, what we keep, and who it is for. No invented numbers. */
export async function AboutContent() {
  const t = await getT();

  return (
    <>
      <AboutHero />

      <section aria-labelledby="about-mission" className="border-b border-line py-20 lg:py-28">
        <Container className="text-center">
          <h2 id="about-mission" className="font-semibold text-brand-strong">
            {t("aboutPage.mission.title")}
          </h2>
          <p className="mx-auto mt-5 max-w-[30ch] text-balance font-display text-[clamp(1.6rem,1.1rem+1.8vw,2.4rem)] font-bold leading-[1.25] text-ink">
            {t("aboutPage.mission.body")}
          </p>
        </Container>
      </section>

      <AboutStory />

      <section aria-labelledby="about-principles" className="bg-surface py-20 lg:py-28">
        <Container>
          <SectionHeading
            id="about-principles"
            title={t("aboutPage.principles.title")}
            lead={t("aboutPage.principles.lead")}
          />
          <ul className="mt-12 grid gap-4 md:grid-cols-3">
            {aboutPrinciples.map(({ icon: Icon, title, body }) => (
              <li key={title} className="rounded-2xl border border-line bg-paper p-6 lg:p-8">
                <span className="grid size-11 place-items-center rounded-xl bg-brand/10 text-brand-strong">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-lg font-semibold text-ink">{t(title)}</h3>
                <p className="mt-2 leading-relaxed text-ink-soft">{t(body)}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section aria-labelledby="about-audiences" className="py-20 lg:py-28">
        <Container>
          <SectionHeading id="about-audiences" title={t("aboutPage.audiences.title")} />
          <ul className="mt-12 grid gap-x-10 gap-y-12 md:grid-cols-3">
            {audiences.map(({ icon: Icon, title, body, link, href }) => (
              <li key={title} className="border-t-2 border-ink pt-6">
                <Icon className="size-6 text-brand-strong" aria-hidden="true" />
                <h3 className="mt-4 font-display text-2xl font-bold text-ink">{t(title)}</h3>
                <p className="mt-3 leading-relaxed text-ink-soft">{t(body)}</p>
                <Link
                  href={href}
                  className="mt-4 inline-block font-semibold text-brand-strong underline-offset-4 hover:underline"
                >
                  {t(link)}
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <ClosingCta />
    </>
  );
}
