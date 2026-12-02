import Link from "next/link";
import { Container } from "@/components/site/Container";
import { SignUpButton } from "@/components/site/SignUpButton";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";
import { waveTilePaths } from "@/lib/render/guilloche";

const waves = waveTilePaths({ width: 28, height: 14, count: 4 });

/** Last call to action, on a panel edged with the same guilloché band as the certificate. */
export async function ClosingCta() {
  const t = await getT();

  return (
    <section aria-labelledby="cta-title" className="pb-20 lg:pb-28">
      <Container>
        <div className="relative overflow-hidden rounded-3xl border border-line bg-surface px-6 py-14 sm:px-12 lg:py-16">
          <svg
            className="absolute inset-x-0 top-0 h-3.5 w-full text-brand/40"
            aria-hidden="true"
            focusable="false"
          >
            <defs>
              <pattern id="cta-waves" width="28" height="14" patternUnits="userSpaceOnUse">
                {waves.map((d) => (
                  <path key={d} d={d} fill="none" stroke="currentColor" strokeWidth="0.6" />
                ))}
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#cta-waves)" />
          </svg>

          <div className="max-w-2xl">
            <h2
              id="cta-title"
              className="font-display text-[clamp(1.75rem,1.2rem+2vw,2.5rem)] font-bold leading-[1.15] text-ink"
            >
              {t("landing.cta.title")}
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-ink-soft">{t("landing.cta.lead")}</p>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <SignUpButton />
            <Link href="/search" className={buttonStyles({ variant: "secondary", size: "lg" })}>
              {t("site.nav.verify")}
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}
