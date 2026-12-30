import { Hash, QrCode } from "lucide-react";
import { Container } from "@/components/site/Container";
import { getT } from "@/contexts/language/server";
import { cn } from "@/lib/utils";
import { otherWays, pinnedParts } from "../content";

const PIN_ICONS = [Hash, QrCode] as const;

/**
 * "Where is the number?": Open, box-free 3-column horizontal editorial guide beneath the /search
 * hero stage (matching the visual rhythm of FeatureTabs & VerifyShowcase). The annotated example
 * certificate is already visible above the fold in SearchSpecimenStage.
 */
export async function FindNumberGuide() {
  const t = await getT();
  const guideItems = [
    ...pinnedParts.map((part, index) => ({
      key: part.title,
      icon: PIN_ICONS[index] ?? Hash,
      accent: index === 1 ? ("verified" as const) : ("brand" as const),
      title: part.title,
      text: part.text,
    })),
    ...otherWays.map((item) => ({
      key: item.title,
      icon: item.icon,
      accent: "brand" as const,
      title: item.title,
      text: item.text,
    })),
  ];

  return (
    <section
      aria-labelledby="find-number"
      className="border-t border-line/75 bg-surface/60 py-14 sm:py-16 lg:py-20"
    >
      <Container>
        {/* Asymmetric Baseline Header matching HowItWorks */}
        <div className="grid grid-cols-1 gap-4 border-b border-line/75 pb-8 lg:grid-cols-12 lg:items-end lg:gap-12 lg:pb-10">
          <div className="lg:col-span-6">
            <h2
              id="find-number"
              className="max-w-[20ch] text-balance text-[clamp(1.65rem,2.5vw,2.25rem)] font-bold leading-[1.08] tracking-[-0.035em] text-ink"
            >
              {t("searchPage.guide.title")}
            </h2>
          </div>
          <div className="lg:col-span-6">
            <p className="max-w-[50ch] text-pretty text-sm leading-relaxed text-ink-soft sm:text-base">
              {t("searchPage.guide.lead")}
            </p>
          </div>
        </div>

        {/* Open Horizontal 3-Column Editorial Strip (zero boxes, matching FeatureTabs & VerifyShowcase) */}
        <ol className="mt-9 grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-10 lg:mt-11">
          {guideItems.map(({ key, icon: Icon, accent, title, text }, idx) => {
            const isVerified = accent === "verified";
            return (
              <li key={key}>
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-xl",
                      isVerified ? "bg-verified/10 text-verified" : "bg-brand/10 text-brand",
                    )}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <span
                    className={cn(
                      "font-mono text-xs font-bold tabular-nums tracking-[0.08em]",
                      isVerified ? "text-verified" : "text-brand",
                    )}
                  >
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "h-px flex-1 bg-gradient-to-r to-transparent",
                      isVerified ? "from-verified/45" : "from-line",
                    )}
                  />
                </div>
                <h3 className="mt-4 text-base font-bold tracking-[-0.02em] text-ink sm:text-[1.0625rem]">
                  {t(title)}
                </h3>
                <p className="mt-1.5 max-w-[40ch] text-sm leading-relaxed text-ink-soft sm:text-[0.9375rem]">
                  {t(text)}
                </p>
              </li>
            );
          })}
        </ol>
      </Container>
    </section>
  );
}
