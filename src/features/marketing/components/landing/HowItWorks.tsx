import Image from "next/image";
import { Check } from "lucide-react";
import { Container } from "@/components/site/Container";
import { getT } from "@/contexts/language/server";
import { cn } from "@/lib/utils";
import { steps } from "../../content";

/**
 * Refined open, box-free editorial "How It Works" section showcasing real Certivo dashboard
 * screenshots (with plain dummy templates and sample participant data) inside quiet-chrome
 * browser windows — zero overlapping badges obscuring the UI.
 */
export async function HowItWorks() {
  const t = await getT();

  return (
    <section
      id="how-it-works"
      aria-labelledby="how-title"
      className="relative overflow-hidden bg-paper py-16 lg:py-28"
    >
      <Container>
        {/* Asymmetric Baseline Header */}
        <div className="grid grid-cols-1 gap-4 border-b border-line/75 pb-10 lg:grid-cols-12 lg:items-end lg:gap-12 lg:pb-12">
          <div className="lg:col-span-7">
            <h2
              id="how-title"
              className="max-w-[20ch] text-balance text-[clamp(1.85rem,2.9vw,2.65rem)] font-bold leading-[1.08] tracking-[-0.035em] text-ink"
            >
              {t("landing.how.title")}
            </h2>
          </div>
          <div className="lg:col-span-5">
            <p className="max-w-[44ch] text-pretty text-base leading-relaxed text-ink-soft sm:text-[1.0625rem]">
              {t("landing.how.lead")}
            </p>
          </div>
        </div>

        {/* 4 Balanced 6/6 Alternating Real App Screenshot Rows */}
        <ol className="mt-14 space-y-16 sm:mt-16 sm:space-y-20 lg:mt-20 lg:space-y-24">
          {steps.map((step, index) => {
            const isReversed = index % 2 === 1;
            return (
              <li
                key={step.id}
                id={step.anchor}
                className="group grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12 xl:gap-16"
              >
                {/* Visual Column: Quiet-Chrome Real App Window */}
                <div
                  className={cn(
                    "lg:col-span-7",
                    isReversed ? "lg:order-1" : "lg:order-2",
                  )}
                >
                  <div className="relative mx-auto w-full max-w-[680px] lg:max-w-none">
                    {/* Soft ambient Hero-style Cobalt/Emerald studio glow */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-5 z-0 rounded-full opacity-70 blur-3xl"
                      style={{
                        background:
                          "radial-gradient(circle, rgb(var(--c-brand) / 0.10) 0%, rgb(var(--c-verified) / 0.05) 52%, transparent 76%)",
                      }}
                    />

                    {/* Subtle Hero-matching architectural dot-grid accent */}
                    <div
                      aria-hidden="true"
                      className={cn(
                        "pointer-events-none absolute z-0 h-24 w-24 opacity-35",
                        isReversed ? "-left-3.5 -top-3.5" : "-right-3.5 -top-3.5",
                      )}
                      style={{
                        backgroundImage:
                          "radial-gradient(rgb(var(--c-brand) / 0.45) 1.25px, transparent 1.25px)",
                        backgroundSize: "12px 12px",
                      }}
                    />

                    {/* Quiet-Chrome Real App Window (no overlapping card hiding the UI) */}
                    <div className="relative z-10 overflow-hidden rounded-2xl border border-line/90 bg-paper shadow-[0_24px_56px_-24px_rgb(11_18_32/0.22),0_2px_8px_rgb(11_18_32/0.05)] transition-shadow duration-300 group-hover:shadow-[0_30px_68px_-24px_rgb(11_18_32/0.28),0_4px_12px_rgb(11_18_32/0.06)]">
                      <div
                        aria-hidden="true"
                        className="flex h-8 items-center gap-3 border-b border-line/75 bg-paper/95 px-3.5"
                      >
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="size-2.5 rounded-full bg-line" />
                          <span className="size-2.5 rounded-full bg-line" />
                          <span className="size-2.5 rounded-full bg-line" />
                        </div>
                        <span className="inline-flex min-w-0 items-center gap-1.5 rounded-md bg-surface/90 px-2.5 py-0.5 font-mono text-[0.65rem] text-ink-soft">
                          <span className="size-1.5 shrink-0 rounded-full bg-verified" />
                          <span className="truncate">{step.routeLabel}</span>
                        </span>
                      </div>

                      <Image
                        src={step.image}
                        alt={t(step.imageAlt)}
                        width={1440}
                        height={900}
                        sizes="(max-width: 1024px) 100vw, 56vw"
                        className="block h-auto w-full"
                      />
                    </div>
                  </div>
                </div>

                {/* Copy Column (pure open typography on bg-paper, zero boxes) */}
                <div
                  className={cn(
                    "lg:col-span-5",
                    isReversed ? "lg:order-2 lg:pl-2" : "lg:order-1 lg:pr-2",
                  )}
                >
                  <div className="max-w-[440px]">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-baseline gap-1 font-mono text-xs tracking-[0.06em]">
                        <span
                          className={cn(
                            "font-bold",
                            step.id === "issue" ? "text-verified" : "text-brand",
                          )}
                        >
                          {step.number}
                        </span>
                        <span className="text-ink-soft/55">/ 04</span>
                      </span>
                      <span
                        aria-hidden="true"
                        className="h-px w-9 bg-gradient-to-r from-brand-strong via-brand to-verified opacity-75"
                      />
                    </div>

                    <h3 className="mt-4 text-balance text-[1.5rem] font-bold leading-[1.14] tracking-[-0.03em] text-ink sm:text-[1.875rem]">
                      {t(step.title)}
                    </h3>
                    <p className="mt-3.5 max-w-[42ch] text-pretty text-[0.9375rem] leading-[1.7] text-ink-soft sm:text-base">
                      {t(step.body)}
                    </p>

                    <ul className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2.5">
                      {step.tags.map((tagKey) => (
                        <li
                          key={tagKey}
                          className="flex items-center gap-2 text-sm font-medium text-ink"
                        >
                          <Check
                            className="size-4 shrink-0 text-verified"
                            strokeWidth={2.5}
                            aria-hidden="true"
                          />
                          <span>{t(tagKey)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </Container>
    </section>
  );
}
