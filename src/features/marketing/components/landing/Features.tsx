import { Container } from "@/components/site/Container";
import { getT } from "@/contexts/language/server";
import { features } from "../../content";
import { SectionHeading } from "./SectionHeading";

/** What an issuing team can do. A plain list with rules, not a grid of cards. */
export async function Features() {
  const t = await getT();

  return (
    <section id="fitur" aria-labelledby="features-title" className="py-20 lg:py-28">
      <Container>
        <SectionHeading
          id="features-title"
          title={t("landing.features.title")}
          lead={t("landing.features.lead")}
        />
        <ul className="mt-14 grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, body }) => (
            <li key={title} className="border-t border-line pt-6">
              <Icon className="size-5 text-brand-strong" aria-hidden="true" />
              <h3 className="mt-4 font-semibold text-ink">{t(title)}</h3>
              <p className="mt-2 leading-relaxed text-ink-soft">{t(body)}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
