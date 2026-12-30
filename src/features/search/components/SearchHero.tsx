import type { ReactNode } from "react";
import { Check, ShieldCheck } from "lucide-react";
import { Container } from "@/components/site/Container";
import { getT } from "@/contexts/language/server";
import { HeroKineticCanvas } from "@/features/marketing";
import { SearchHeroForm } from "./SearchHeroForm";
import { SearchSpecimenStage } from "./SearchSpecimenStage";

interface SearchHeroProps {
  defaultValue: string;
  /** Rendered directly beneath the lookup capsule when a search finds no match. */
  answer?: ReactNode;
}

/**
 * Top of /search: Asymmetric 12-column editorial verification stage built in the exact visual
 * language of the landing Hero:
 * - Left 6 cols: bold left-aligned H1, concise lead, elevated Hero-style lookup capsule,
 *   inline lookup miss feedback (when present), and verified micro-strip.
 * - Right 6 cols: SearchSpecimenStage showing the annotated example certificate & floating toast
 *   right above the fold.
 */
export async function SearchHero({ defaultValue, answer }: SearchHeroProps) {
  const t = await getT();
  const microTrust = [
    t("landing.proof.qr"),
    t("landing.proof.files"),
    t("landing.proof.languages"),
  ];

  return (
    <section
      aria-labelledby="search-hero-title"
      className="relative flex min-h-[calc(100svh-var(--site-header-height)-4.5rem)] flex-col justify-center overflow-hidden bg-paper"
    >
      {/* Subtle interactive Guilloché wave field matching Hero.tsx */}
      <div className="pointer-events-none absolute inset-0 opacity-60" aria-hidden="true">
        <HeroKineticCanvas />
      </div>

      {/* Main 12-Column Asymmetric Stage */}
      <div className="relative z-10 flex flex-1 items-center">
        <Container className="py-10 sm:py-12 lg:py-14">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12 xl:gap-16">
            {/* Left 6 Cols: Editorial Copy, Lookup Capsule, Inline Feedback, Micro-Trust */}
            <div className="flex flex-col items-start lg:col-span-6">
              <h1
                id="search-hero-title"
                className="max-w-[14ch] text-balance text-[clamp(2.35rem,4vw,3.95rem)] font-bold leading-[1.03] tracking-[-0.04em] text-ink"
              >
                {t("searchPage.title")}
              </h1>

              <p className="mt-4 max-w-[48ch] text-pretty text-base leading-relaxed text-ink-soft sm:text-[1.0625rem]">
                {t("searchPage.lead")}
              </p>

              <SearchHeroForm
                defaultValue={defaultValue}
                labels={{
                  formLabel: t("searchPage.formLabel"),
                  placeholder: t("searchPage.placeholder"),
                  submit: t("landing.verify.submit"),
                  clear: t("app.list.clearSearch"),
                  hint: t("searchPage.hint"),
                }}
              />

              {/* Inline Miss Feedback: visible immediately above the fold without scrolling */}
              {answer && <div className="mt-5 w-full max-w-[540px]">{answer}</div>}

              {/* Hero-matching clean trust micro-strip */}
              <ul className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-ink-soft">
                {microTrust.map((item) => (
                  <li key={item} className="inline-flex items-center gap-1.5">
                    <Check className="size-3.5 shrink-0 text-verified" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              {/* Quiet official-record statement hairline */}
              <p className="mt-6 flex max-w-[52ch] items-start gap-2 border-t border-line/75 pt-4 text-xs leading-relaxed text-ink-soft">
                <ShieldCheck
                  className="mt-0.5 size-4 shrink-0 text-verified"
                  aria-hidden="true"
                />
                <span>{t("searchPage.trust")}</span>
              </p>
            </div>

            {/* Right 6 Cols: Above-the-Fold Annotated Specimen & Floating Proof Stage */}
            <div className="lg:col-span-6">
              <SearchSpecimenStage />
            </div>
          </div>
        </Container>
      </div>
    </section>
  );
}
