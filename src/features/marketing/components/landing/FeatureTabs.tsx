import Image from "next/image";
import { Container } from "@/components/site/Container";
import { getT } from "@/contexts/language/server";
import { cn } from "@/lib/utils";
import { featureTabs } from "../../content";
import { FeatureTabsView } from "./FeatureTabsView";

/**
 * Cinema Product Stage "Explore Features" section (Notion / Attio / Linear inspired):
 * - Centered editorial heading + floating segmented pill dock switcher
 * - Wide studio-pedestal app window showcasing real 1440×900 Certivo screenshots
 * - Box-free horizontal 3-step editorial walkthrough beneath the stage
 */
export async function FeatureTabs() {
  const t = await getT();
  const stepsLabel = t("landing.tabs.stepsLabel");

  const items = featureTabs.map(
    ({ id, icon: Icon, tab, title, body, screenshot, screenshotAlt, routeLabel, steps }) => ({
      id,
      trigger: (
        <>
          <Icon aria-hidden="true" />
          {t(tab)}
        </>
      ),
      panel: (
        <div className="mx-auto max-w-[1140px]">
          {/* Part A: Full-Width Studio Pedestal & Quiet-Chrome App Window */}
          <div className="relative">
            {/* Soft Cobalt/Emerald radial halo */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-x-6 -bottom-6 top-6 z-0 rounded-[40px] opacity-70 blur-3xl"
              style={{
                background:
                  "radial-gradient(ellipse at 50% 45%, rgb(var(--c-brand) / 0.12) 0%, rgb(var(--c-verified) / 0.05) 50%, transparent 75%)",
              }}
            />

            {/* Subtle architectural dot-grid studio mat */}
            <div className="relative z-10 overflow-hidden rounded-[22px] border border-line/80 bg-gradient-to-b from-surface via-surface/85 to-paper p-2 shadow-[0_24px_60px_-34px_rgb(11_18_32/0.16)] sm:rounded-[28px] sm:p-3.5 lg:rounded-[32px] lg:p-5">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-35"
                style={{
                  backgroundImage:
                    "radial-gradient(rgb(var(--c-brand) / 0.25) 1px, transparent 1px)",
                  backgroundSize: "18px 18px",
                }}
              />

              {/* Quiet-Chrome Real App Window */}
              <div className="relative z-10 overflow-hidden rounded-[14px] bg-paper shadow-[0_28px_70px_-24px_rgb(11_18_32/0.26),0_2px_10px_rgb(11_18_32/0.06)] ring-1 ring-ink/[0.08] sm:rounded-[18px] lg:rounded-[20px]">
                <div
                  aria-hidden="true"
                  className="flex h-9 items-center justify-between gap-3 border-b border-line/75 bg-paper/95 px-3.5 sm:h-10 sm:px-4"
                >
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="size-2.5 rounded-full bg-line" />
                    <span className="size-2.5 rounded-full bg-line" />
                    <span className="size-2.5 rounded-full bg-line" />
                  </div>

                  <span className="inline-flex min-w-0 max-w-[340px] items-center gap-2 rounded-lg bg-surface/90 px-3 py-1 font-mono text-[0.6875rem] text-ink-soft">
                    <span className="size-1.5 shrink-0 rounded-full bg-verified" />
                    <span className="truncate">{routeLabel}</span>
                  </span>

                  <span className="hidden shrink-0 text-[0.6875rem] font-medium text-ink-soft sm:inline">
                    {t(tab)}
                  </span>
                </div>

                <Image
                  src={screenshot}
                  alt={t(screenshotAlt)}
                  width={1440}
                  height={900}
                  sizes="(max-width: 1200px) 100vw, 1100px"
                  className="block h-auto w-full"
                />
              </div>
            </div>
          </div>

          {/* Part B: Box-Free Editorial Narrative + Horizontal 3-Step Strip */}
          <div className="mt-9 sm:mt-11 lg:mt-12">
            <div className="grid grid-cols-1 gap-3 border-b border-line/75 pb-7 lg:grid-cols-12 lg:items-end lg:gap-10 lg:pb-8">
              <div className="lg:col-span-6">
                <h3 className="text-balance text-[1.375rem] font-bold leading-[1.15] tracking-[-0.03em] text-ink sm:text-[1.75rem]">
                  {t(title)}
                </h3>
              </div>
              <div className="lg:col-span-6">
                <p className="max-w-[54ch] text-pretty text-[0.9375rem] leading-relaxed text-ink-soft sm:text-base">
                  {t(body)}
                </p>
              </div>
            </div>

            <ol
              aria-label={stepsLabel}
              className="mt-7 grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-8 lg:gap-10"
            >
              {steps.map((stepKey, idx) => {
                const isLast = idx === steps.length - 1;
                return (
                  <li key={stepKey}>
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          "font-mono text-xs font-bold tabular-nums tracking-[0.08em]",
                          isLast ? "text-verified" : "text-brand",
                        )}
                      >
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "h-px flex-1 bg-gradient-to-r to-transparent",
                          isLast ? "from-verified/45" : "from-line",
                        )}
                      />
                    </div>
                    <p className="mt-3 text-sm leading-[1.65] text-ink sm:text-[0.9375rem]">
                      {t(stepKey)}
                    </p>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      ),
    }),
  );

  return (
    <section
      id="features"
      aria-labelledby="features-title"
      className="relative overflow-hidden border-t border-line/70 bg-paper py-16 lg:py-28"
    >
      {/* Subtle top ambient radial studio wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] opacity-80"
        style={{
          background:
            "radial-gradient(ellipse 65% 75% at 50% 0%, rgb(var(--c-brand) / 0.045) 0%, transparent 72%)",
        }}
      />

      <Container className="relative z-10">
        <div className="mx-auto max-w-3xl text-center">
          <h2
            id="features-title"
            className="mx-auto max-w-[22ch] text-balance text-[clamp(1.9rem,3.1vw,2.85rem)] font-bold leading-[1.06] tracking-[-0.035em] text-ink"
          >
            {t("landing.tabs.title")}
          </h2>
          <p className="mx-auto mt-4 max-w-[50ch] text-pretty text-base leading-relaxed text-ink-soft sm:text-[1.0625rem]">
            {t("landing.tabs.lead")}
          </p>
        </div>

        <FeatureTabsView label={t("landing.tabs.listLabel")} items={items} />
      </Container>
    </section>
  );
}
