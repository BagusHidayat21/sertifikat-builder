import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { Container } from "@/components/site/Container";
import { getT } from "@/contexts/language/server";
import { type FeatureTabId, featureTabs } from "../../content";
import { FeatureTabsView } from "./FeatureTabsView";
import { SectionHeading } from "./SectionHeading";
import { EmailVisual, TeamVisual } from "./visuals/DeliveryVisuals";
import { EditorVisual } from "./visuals/EditorVisual";
import { GenerateVisual, ImportVisual } from "./visuals/DataVisuals";

/** The picture next to each tab's text. Drawn with HTML, so it stays sharp and translated. */
const visuals: Record<FeatureTabId, () => Promise<ReactNode>> = {
  editor: EditorVisual,
  import: ImportVisual,
  generate: GenerateVisual,
  email: EmailVisual,
  team: TeamVisual,
};

/** What an issuing team gets, one tab per job, each with a small picture of the screen. */
export async function FeatureTabs() {
  const t = await getT();

  const items = await Promise.all(
    featureTabs.map(async ({ id, icon: Icon, tab, title, body, points }) => {
      const Visual = visuals[id];
      return {
        id,
        trigger: (
          <>
            <Icon aria-hidden="true" />
            {t(tab)}
          </>
        ),
        panel: (
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-12">
            <div className="min-w-0">
              <h3 className="text-2xl font-bold leading-snug text-ink sm:text-[1.75rem]">
                {t(title)}
              </h3>
              <p className="mt-4 max-w-[48ch] leading-relaxed text-ink-soft">{t(body)}</p>
              <ul className="mt-6 space-y-3">
                {points.map((point) => (
                  <li key={point} className="flex gap-3 text-ink">
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-verified/10 text-verified">
                      <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                    </span>
                    <span className="leading-relaxed">{t(point)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div aria-hidden="true" className="min-w-0">
              {await Visual()}
            </div>
          </div>
        ),
      };
    }),
  );

  return (
    <section id="fitur" aria-labelledby="features-title" className="py-14 lg:py-20">
      <Container>
        <SectionHeading
          id="features-title"
          title={t("landing.tabs.title")}
          lead={t("landing.tabs.lead")}
        />
        <FeatureTabsView label={t("landing.tabs.listLabel")} items={items} />
      </Container>
    </section>
  );
}
