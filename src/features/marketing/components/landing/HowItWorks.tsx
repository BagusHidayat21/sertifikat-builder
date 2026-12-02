import { Container } from "@/components/site/Container";
import { getT } from "@/contexts/language/server";
import { steps } from "../../content";
import { SectionHeading } from "./SectionHeading";

/** The four steps from a design to delivered certificates. Numbered because it is a sequence. */
export async function HowItWorks() {
  const t = await getT();

  return (
    <section
      id="cara-kerja"
      aria-labelledby="how-title"
      className="border-t border-line py-20 lg:py-28"
    >
      <Container>
        <SectionHeading
          id="how-title"
          title={t("landing.how.title")}
          lead={t("landing.how.lead")}
        />

        <ol className="mt-14 grid gap-10 md:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {steps.map((step, index) => (
            <li key={step.title} className="relative">
              <div className="flex items-center gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-brand/40 bg-paper font-display text-lg font-bold text-brand-strong">
                  {index + 1}
                </span>
                {index < steps.length - 1 && (
                  <span className="hidden h-px flex-1 bg-line lg:block" aria-hidden="true" />
                )}
              </div>
              <h3 className="mt-5 text-lg font-semibold text-ink">{t(step.title)}</h3>
              <p className="mt-2 leading-relaxed text-ink-soft">{t(step.body)}</p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
