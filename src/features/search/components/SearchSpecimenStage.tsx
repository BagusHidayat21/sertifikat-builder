import { Check } from "lucide-react";
import { getT } from "@/contexts/language/server";
import { AnnotatedSpecimen, specimenRows } from "@/features/marketing";

/**
 * Right-hand 6-column visual stage of /search, built in the exact architectural language of
 * HeroParallaxShowcase:
 * - Soft radial Cobalt/Emerald studio aura + corner dot-grid accent
 * - Real AnnotatedSpecimen certificate paper (pins 1 & 2 visible above the fold)
 * - Two Hero-sibling frosted floating micro-cards (top-right live verified toast, bottom-left pin key)
 */
export async function SearchSpecimenStage() {
  const t = await getT();
  const sample = specimenRows[0];

  return (
    <div
      aria-hidden="true"
      className="relative mx-auto w-full max-w-[580px] pb-10 pt-8 sm:pb-12 sm:pt-10 lg:max-w-none lg:pb-10 lg:pt-8"
    >
      {/* Layer 0: Soft ambient Cobalt/Emerald studio halo */}
      <div
        className="pointer-events-none absolute -inset-4 z-0 rounded-[44px] opacity-75 blur-3xl"
        style={{
          background:
            "radial-gradient(ellipse at 52% 48%, rgb(var(--c-brand) / 0.13) 0%, rgb(var(--c-verified) / 0.07) 52%, transparent 76%)",
        }}
      />

      {/* Architectural dot-grid corner accent matching Hero & HowItWorks */}
      <div
        className="pointer-events-none absolute -left-2 top-3 z-0 h-24 w-24 opacity-35 sm:-left-4 sm:top-4"
        style={{
          backgroundImage:
            "radial-gradient(rgb(var(--c-brand) / 0.45) 1.25px, transparent 1.25px)",
          backgroundSize: "12px 12px",
        }}
      />

      {/* Layer 1: Architectural Backdrop Pedestal & Annotated Specimen Paper */}
      <div className="relative z-10 overflow-hidden rounded-[24px] border border-line/85 bg-gradient-to-b from-brand/[0.045] via-surface/90 to-paper p-3 shadow-[inset_0_1px_0_rgb(255_255_255/0.8),0_28px_70px_-34px_rgb(11_18_32/0.18)] sm:rounded-[30px] sm:p-5">
        <div className="pointer-events-none absolute inset-2.5 rounded-[18px] border border-brand/10 sm:rounded-[22px]" />
        <div className="relative z-10">
          <AnnotatedSpecimen />
        </div>
      </div>

      {/* Layer 2: Top-Right Hero-Sibling Verified Toast */}
      <div className="absolute right-0 top-0 z-20 w-[228px] sm:-right-2 sm:top-1 sm:w-[248px]">
        <div className="animate-hero-float-delayed overflow-hidden rounded-2xl border border-line/95 bg-paper/95 shadow-[0_18px_42px_-16px_rgb(11_18_32/0.16),0_2px_6px_rgb(11_18_32/0.04)] backdrop-blur-xl">
          <div className="h-[2.5px] w-full bg-gradient-to-r from-brand-strong via-brand to-verified" />
          <div className="flex items-center gap-2.5 p-2.5 sm:p-3">
            <span className="relative flex size-8 shrink-0 items-center justify-center rounded-xl bg-verified/10 text-verified">
              <Check className="size-4 stroke-[2.5]" />
              <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-verified ring-2 ring-paper" />
            </span>
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-xs font-bold text-ink">
                {t("landing.check.result.valid")}
              </p>
              <p className="mt-1 truncate font-mono text-[0.65rem] text-ink-soft">
                /verify/{sample.number}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Layer 3: Bottom-Left Frosted Callout Legend matching pins (1) & (2) on the certificate */}
      <div className="absolute bottom-0 left-0 z-20 max-w-[calc(100%-0.5rem)] sm:-left-2 sm:bottom-1">
        <div className="animate-hero-float overflow-hidden rounded-2xl border border-line/95 bg-paper/95 shadow-[0_20px_46px_-18px_rgb(11_18_32/0.18),0_2px_6px_rgb(11_18_32/0.04)] backdrop-blur-xl">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-3.5 py-2.5 text-xs font-semibold text-ink sm:px-4">
            <span className="inline-flex items-center gap-2">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-brand-strong font-mono text-[0.6875rem] font-bold text-brand-on">
                1
              </span>
              <span>{t("searchPage.guide.number.title")}</span>
            </span>
            <span className="h-3.5 w-px bg-line" />
            <span className="inline-flex items-center gap-2">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-brand-strong font-mono text-[0.6875rem] font-bold text-brand-on">
                2
              </span>
              <span>{t("searchPage.guide.qr.title")}</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
