import Form from "next/form";
import Link from "next/link";
import { ArrowUpRight, Check, Search } from "lucide-react";
import { Container } from "@/components/site/Container";
import { HashLink } from "@/components/site/HashLink";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";
import { HeroKineticCanvas } from "./HeroKineticCanvas";
import { HeroParallaxShowcase } from "./HeroParallaxShowcase";
import { ProofStrip } from "./ProofStrip";

/**
 * Full-screen (100svh) Editorial SaaS Hero with integrated bottom Running Text marquee.
 * First viewport shows:
 * - Main asymmetric 12-column stage (left: copy + CTAs + instant verify capsule; right: PNG cutout + 3 live floating cards)
 * - Dual-ribbon editorial running text (ProofStrip) docked flush at the bottom of the first screen.
 */
export async function Hero() {
  const t = await getT();

  return (
    <section
      aria-labelledby="hero-title"
      className="relative flex min-h-[calc(100svh-var(--site-header-height))] flex-col justify-between overflow-hidden bg-paper"
    >
      {/* Subtle interactive Guilloché wave field behind the pure white stage */}
      <div className="pointer-events-none absolute inset-0 opacity-65" aria-hidden="true">
        <HeroKineticCanvas />
      </div>

      {/* Main Hero Stage (vertically centered in the available viewport space above the marquee) */}
      <div className="relative z-10 flex flex-1 items-center">
        <Container className="py-6 sm:py-8 lg:py-4">
          <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
            {/* Left 6 Cols: Editorial Copy, Primary CTAs, and Instant Verify Capsule */}
            <div className="flex flex-col items-start lg:col-span-6">
              <h1
                id="hero-title"
                className="mt-4 max-w-[15ch] text-balance text-[clamp(2.4rem,4.1vw,4.15rem)] font-bold leading-[1.03] tracking-[-0.04em] text-ink"
              >
                {t("landing.hero.title")}
              </h1>

              <p className="mt-4 max-w-[48ch] text-pretty text-base leading-relaxed text-ink-soft sm:text-[1.0625rem]">
                {t("landing.hero.lead")}
              </p>

              {/* Primary & Secondary Action Pills */}
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href="/register"
                  className={buttonStyles({
                    size: "lg",
                    className:
                      "group h-12 rounded-full px-7 text-[0.9375rem] shadow-[0_2px_4px_rgb(var(--c-brand-strong)/0.25),0_16px_32px_-12px_rgb(var(--c-brand-strong)/0.55)]",
                  })}
                >
                  <span>{t("site.account.signUp")}</span>
                  <ArrowUpRight
                    aria-hidden="true"
                    className="size-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  />
                </Link>
                <HashLink
                  href="/#how-it-works"
                  className={buttonStyles({
                    variant: "secondary",
                    size: "lg",
                    className:
                      "h-12 rounded-full border-line bg-paper/90 px-6 text-[0.9375rem] backdrop-blur-md",
                  })}
                >
                  {t("landing.hero.secondary")}
                </HashLink>
              </div>

              {/* Elevated Instant Certificate Verify Capsule (works without JS via GET /search?q=...) */}
              <Form
                action="/search"
                className="mt-6 w-full max-w-[520px] rounded-2xl border border-line bg-paper/95 p-1.5 shadow-[0_14px_34px_-18px_rgb(11_18_32/0.16),0_1px_3px_rgb(11_18_32/0.04)] transition-colors focus-within:border-brand/60"
              >
                <label htmlFor="hero-verify-input" className="sr-only">
                  {t("landing.verify.label")}
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5 pl-3">
                    <Search className="size-4 shrink-0 text-ink-soft" aria-hidden="true" />
                    <input
                      id="hero-verify-input"
                      name="q"
                      type="search"
                      required
                      minLength={2}
                      autoComplete="off"
                      placeholder={t("landing.verify.placeholder")}
                      className="h-10 min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-soft/75 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl bg-brand-strong px-4 text-xs font-semibold text-brand-on shadow-[0_1px_2px_rgb(var(--c-brand-strong)/0.28)] transition-colors hover:bg-brand-strong/90"
                  >
                    {t("landing.verify.submit")}
                    <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              </Form>

              {/* Clean Trust Micro-Strip */}
              <ul className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-ink-soft">
                <li className="inline-flex items-center gap-1.5">
                  <Check className="size-3.5 text-verified" aria-hidden="true" />
                  <span>Public QR &amp; URL</span>
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <Check className="size-3.5 text-verified" aria-hidden="true" />
                  <span>Bulk CSV Issuance</span>
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <Check className="size-3.5 text-verified" aria-hidden="true" />
                  <span>Zero Watermark</span>
                </li>
              </ul>
            </div>

            {/* Right 6 Cols: Multi-Layer Parallax PNG Cutout Stage */}
            <div className="lg:col-span-6">
              <HeroParallaxShowcase verifiedLabel={t("landing.stage.verified")} />
            </div>
          </div>
        </Container>
      </div>

      {/* Bottom Docked Editorial Running Text Marquee (visible inside the first screen) */}
      <div className="relative z-10 shrink-0">
        <ProofStrip />
      </div>
    </section>
  );
}
