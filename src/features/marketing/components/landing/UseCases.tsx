import { Container } from "@/components/site/Container";
import { getT } from "@/contexts/language/server";
import { useCases } from "../../content";
import { UseCasesView, type UseCaseViewItem } from "./UseCasesView";

/**
 * Solid-color Swiss editorial document gallery (#uses):
 * Zero gradients, zero blur halos, zero CTA buttons — paired with 5 real print-ready dummy templates.
 */
export async function UseCases() {
  const t = await getT();
  const landscapeLabel = t("landing.uses.orientation.landscape");
  const portraitLabel = t("landing.uses.orientation.portrait");

  const landscapeCount = useCases.filter((u) => u.orientation === "landscape").length;
  const portraitCount = useCases.filter((u) => u.orientation === "portrait").length;

  const items: UseCaseViewItem[] = useCases.map((u) => ({
    id: u.id,
    number: u.number,
    title: t(u.title),
    body: t(u.body),
    orientation: u.orientation,
    orientationLabel: u.orientation === "portrait" ? portraitLabel : landscapeLabel,
    image: u.image,
    imageAlt: t(u.imageAlt),
  }));

  return (
    <section aria-labelledby="uses-title" className="bg-paper py-16 lg:py-24">
      <Container>
        {/* Top Swiss Editorial Baseline Header */}
        <div className="grid grid-cols-1 gap-6 border-b border-line pb-10 lg:grid-cols-12 lg:items-end lg:gap-12 lg:pb-12">
          <div className="lg:col-span-7">
            <h2
              id="uses-title"
              className="max-w-[18ch] text-balance text-[clamp(1.85rem,3vw,2.75rem)] font-bold leading-[1.06] tracking-[-0.035em] text-ink"
            >
              {t("landing.uses.title")}
            </h2>
          </div>

          <div className="lg:col-span-5">
            <p className="max-w-[44ch] text-pretty text-base leading-relaxed text-ink-soft sm:text-[1.0625rem]">
              {t("landing.uses.lead")}
            </p>
            <p className="mt-4 font-mono text-xs font-medium text-ink-soft">
              {landscapeCount} {landscapeLabel} · {portraitCount} {portraitLabel}
            </p>
          </div>
        </div>

        <UseCasesView
          items={items}
          tablistLabel={t("landing.uses.tablistLabel")}
          validLabel={t("landing.check.result.valid")}
          filesLabel={t("landing.proof.files")}
        />
      </Container>
    </section>
  );
}
