import { Container } from "@/components/site/Container";
import { getT } from "@/contexts/language/server";
import { cn } from "@/lib/utils";
import { aboutStory } from "../../content";
import { SectionHeading } from "../landing/SectionHeading";

/** Why Certify exists: two problems, then the answer, read top to bottom along a line. */
export async function AboutStory() {
  const t = await getT();

  return (
    <section aria-labelledby="about-story" className="py-14 lg:py-20">
      <Container className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-14">
        <SectionHeading
          id="about-story"
          title={t("aboutPage.story.title")}
          className="lg:sticky lg:top-[calc(var(--site-header-height)+2rem)] lg:self-start"
        />
        <ol className="relative space-y-9 before:absolute before:bottom-6 before:left-5 before:top-6 before:w-px before:bg-line">
          {aboutStory.map(({ icon: Icon, title, body }, index) => {
            const answer = index === aboutStory.length - 1;
            return (
              <li key={title} className="relative flex gap-6">
                <span
                  className={cn(
                    "relative grid size-10 shrink-0 place-items-center rounded-full border",
                    answer
                      ? "border-verified bg-verified text-paper"
                      : "border-line bg-paper text-ink-soft",
                  )}
                >
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div className="pt-1.5">
                  <h3
                    className={cn("text-xl font-semibold", answer ? "text-verified" : "text-ink")}
                  >
                    {t(title)}
                  </h3>
                  <p className="mt-3 max-w-[58ch] text-lg leading-relaxed text-ink-soft">
                    {t(body)}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </Container>
    </section>
  );
}
