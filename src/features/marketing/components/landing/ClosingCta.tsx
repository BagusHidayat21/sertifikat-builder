import Link from "next/link";
import { Container } from "@/components/site/Container";
import { getT } from "@/contexts/language/server";
import { waveTilePaths } from "@/lib/render/guilloche";

const waves = waveTilePaths({ width: 28, height: 14, count: 4 });

/** Last call to action: a brand-blue band edged with the same guilloché waves as the certificate. */
export async function ClosingCta() {
  const t = await getT();

  return (
    <section aria-labelledby="cta-title" className="pb-14 lg:pb-20">
      <Container>
        <div className="relative overflow-hidden rounded-[28px] bg-brand-strong px-6 py-12 text-center text-brand-on sm:px-12 lg:py-14">
          <svg
            className="absolute inset-0 size-full text-brand-on opacity-[0.12]"
            aria-hidden="true"
            focusable="false"
          >
            <defs>
              <pattern id="cta-waves" width="28" height="14" patternUnits="userSpaceOnUse">
                {waves.map((d) => (
                  <path key={d} d={d} fill="none" stroke="currentColor" strokeWidth="0.6" />
                ))}
              </pattern>
              <radialGradient id="cta-fade">
                <stop offset="0.35" stopColor="white" stopOpacity="0" />
                <stop offset="1" stopColor="white" stopOpacity="1" />
              </radialGradient>
              <mask id="cta-mask">
                <rect width="100%" height="100%" fill="url(#cta-fade)" />
              </mask>
            </defs>
            <rect width="100%" height="100%" fill="url(#cta-waves)" mask="url(#cta-mask)" />
          </svg>

          <div className="relative mx-auto max-w-2xl">
            <h2
              id="cta-title"
              className="text-balance font-display text-[clamp(1.9rem,1.3rem+2.2vw,2.75rem)] font-bold leading-[1.12]"
            >
              {t("landing.cta.title")}
            </h2>
            <p className="mt-4 text-lg leading-relaxed opacity-90">{t("landing.cta.lead")}</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link
                href="/daftar"
                className="inline-flex h-12 items-center rounded-[10px] bg-paper px-6 font-semibold text-ink transition-[background-color,transform] duration-150 hover:bg-surface active:scale-[0.97] focus-visible:outline-brand-on motion-reduce:active:scale-100"
              >
                {t("site.account.signUp")}
              </Link>
              <Link
                href="/search"
                className="inline-flex h-12 items-center rounded-[10px] border border-brand-on/40 px-6 font-semibold transition-[background-color,transform] duration-150 hover:bg-brand-on/10 active:scale-[0.97] focus-visible:outline-brand-on motion-reduce:active:scale-100"
              >
                {t("landing.cta.check")}
              </Link>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
