import Link from "next/link";
import { ArrowUpRight, Search } from "lucide-react";
import { Container } from "@/components/site/Container";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";
import { rosettePath, waveTilePaths } from "@/lib/render/guilloche";
import { proofPoints } from "../../content";
import { specimenQrSvg } from "../../specimen";

const waves = waveTilePaths({ width: 32, height: 16, count: 4 });
const rosette = rosettePath({ cx: 0, cy: 0, outer: 40, inner: 5, pen: 13, samples: 1200 });

/**
 * Editorial closing CTA finale stage (used on / and /about):
 * Pairs Hero-matching pill CTAs and factual proof points with a server-rendered
 * certificate specimen card over subtle guilloché waves and rosette watermark.
 */
export async function ClosingCta() {
  const [t, qrSvg] = await Promise.all([getT(), specimenQrSvg()]);

  return (
    <section
      id="cta"
      aria-labelledby="cta-title"
      className="border-t border-line bg-paper py-16 sm:py-20 lg:py-24"
    >
      <Container>
        <div className="group/stage relative overflow-hidden rounded-[28px] border border-line bg-surface shadow-[0_24px_64px_-32px_rgb(11_18_32/0.16),0_2px_8px_rgb(11_18_32/0.04)]">
          {/* Top signature accent strip */}
          <div
            aria-hidden="true"
            className="h-1 w-full bg-gradient-to-r from-brand-strong via-brand to-verified"
          />

          {/* Ambient Cobalt/Emerald studio glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 size-[420px] rounded-full blur-3xl"
            style={{
              background:
                "radial-gradient(circle, rgb(var(--c-brand) / 0.12) 0%, rgb(var(--c-verified) / 0.08) 52%, transparent 74%)",
            }}
          />

          {/* Subtle Guilloché wave pattern */}
          <svg
            className="pointer-events-none absolute inset-0 size-full text-brand opacity-[0.1]"
            aria-hidden="true"
            focusable="false"
          >
            <defs>
              <pattern id="closing-cta-waves" width="32" height="16" patternUnits="userSpaceOnUse">
                {waves.map((d) => (
                  <path key={d} d={d} fill="none" stroke="currentColor" strokeWidth="0.6" />
                ))}
              </pattern>
              <radialGradient id="closing-cta-fade" cx="80%" cy="50%" r="65%">
                <stop offset="0" stopColor="white" stopOpacity="1" />
                <stop offset="1" stopColor="white" stopOpacity="0" />
              </radialGradient>
              <mask id="closing-cta-mask">
                <rect width="100%" height="100%" fill="url(#closing-cta-fade)" />
              </mask>
            </defs>
            <rect
              width="100%"
              height="100%"
              fill="url(#closing-cta-waves)"
              mask="url(#closing-cta-mask)"
            />
          </svg>

          {/* Sculptural Guilloché rosette watermark */}
          <svg
            aria-hidden="true"
            focusable="false"
            viewBox="-55 -55 110 110"
            fill="none"
            className="pointer-events-none absolute -bottom-24 -right-20 size-[340px] text-brand opacity-[0.09] sm:size-[420px]"
          >
            <path d={rosette} stroke="currentColor" strokeWidth="0.45" />
          </svg>

          <div className="relative z-10 grid grid-cols-1 items-center gap-10 p-6 sm:p-10 lg:grid-cols-12 lg:gap-12 lg:p-14 xl:p-16">
            {/* Left 7 Cols: Display copy, Hero-matching pills, and factual proof strip */}
            <div className="lg:col-span-7">
              <h2
                id="cta-title"
                className="max-w-[17ch] text-balance text-[clamp(2rem,3.4vw,3.1rem)] font-bold leading-[1.05] tracking-[-0.04em] text-ink"
              >
                {t("landing.cta.title")}
              </h2>

              <p className="mt-4 max-w-[46ch] text-pretty text-base leading-relaxed text-ink-soft sm:text-[1.0625rem]">
                {t("landing.cta.lead")}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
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
                    className="size-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transform-none"
                  />
                </Link>

                <Link
                  href="/search"
                  className={buttonStyles({
                    variant: "secondary",
                    size: "lg",
                    className:
                      "group h-12 rounded-full border-line bg-paper/90 px-6 text-[0.9375rem] backdrop-blur-md",
                  })}
                >
                  <Search
                    aria-hidden="true"
                    className="size-4 text-ink-soft transition-colors group-hover:text-brand-strong"
                  />
                  <span>{t("landing.cta.check")}</span>
                  <ArrowUpRight
                    aria-hidden="true"
                    className="size-4 text-ink-soft transition-[color,transform] duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand-strong motion-reduce:transform-none"
                  />
                </Link>
              </div>

              <ul className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2.5 border-t border-line/80 pt-6">
                {proofPoints.map(({ icon: Icon, text }) => (
                  <li
                    key={text}
                    className="inline-flex items-center gap-2 text-xs font-medium text-ink-soft sm:text-[0.8125rem]"
                  >
                    <Icon aria-hidden="true" className="size-3.5 shrink-0 text-verified" />
                    <span>{t(text)}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Right 5 Cols: Physical certificate specimen stack (decorative) */}
            <div aria-hidden="true" className="lg:col-span-5">
              <div className="relative mx-auto w-full max-w-[420px] pb-6 pt-2 lg:mx-0 lg:max-w-none lg:pb-8">
                {/* Back ghost sheet signaling batch issuance */}
                <div className="absolute inset-x-4 bottom-8 top-0 -rotate-3 rounded-2xl border border-line/90 bg-paper/75 transition-transform duration-300 ease-out group-hover/stage:-translate-y-1 group-hover/stage:-rotate-6 motion-reduce:transform-none motion-reduce:transition-none" />

                {/* Front physical certificate card */}
                <div className="theme-light relative overflow-hidden rounded-2xl border border-line bg-paper shadow-[0_24px_56px_-22px_rgb(11_18_32/0.24),0_2px_6px_rgb(11_18_32/0.06)] transition-transform duration-300 ease-out group-hover/stage:-translate-y-1.5 motion-reduce:transform-none motion-reduce:transition-none">
                  <div className="h-1 w-full bg-gradient-to-r from-brand-strong via-brand to-verified" />

                  <div className="p-5 sm:p-6">
                    {/* Header row */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand/10 font-mono text-[0.65rem] font-bold text-brand">
                          SN
                        </span>
                        <span className="truncate text-xs font-semibold tracking-[-0.01em] text-ink">
                          Studio Nusantara
                        </span>
                      </div>

                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-verified/10 px-2.5 py-1 text-[0.6875rem] font-semibold text-verified">
                        <span className="size-1.5 rounded-full bg-verified" />
                        {t("landing.stage.verified")}
                      </span>
                    </div>

                    {/* Specimen body */}
                    <div className="my-4 border-y border-line/80 py-4">
                      <p className="text-[0.6875rem] font-semibold tracking-[0.04em] text-brand">
                        {t("landing.specimen.title")}
                      </p>
                      <p className="mt-1.5 font-certificate text-xl font-bold tracking-[-0.02em] text-ink sm:text-[1.375rem]">
                        Nadia Kusuma
                      </p>
                      <p className="mt-1 text-xs text-ink-soft">
                        Product Design Systems · 18 Aug 2026
                      </p>
                    </div>

                    {/* Bottom serial & real server-rendered QR */}
                    <div className="flex items-end justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-semibold text-ink">CTV-2026-0141</p>
                        <p className="mt-0.5 truncate font-mono text-[0.65rem] text-ink-soft">
                          certivo.cloud/verify/CTV-2026-0141
                        </p>
                      </div>

                      <div
                        className="size-14 shrink-0 overflow-hidden rounded-lg border border-line bg-paper p-1 [&_svg]:size-full"
                        style={{ width: 56, height: 56 }}
                        dangerouslySetInnerHTML={{ __html: qrSvg }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
