import { Hash, Link2 } from "lucide-react";
import { Container } from "@/components/site/Container";
import { getT } from "@/contexts/language/server";
import { specimenQrSvg } from "../../specimen";

/**
 * Swiss editorial verification section (#verify) — Mercury / Wise / Vanta inspired:
 * - 100% solid semantic surface & ink colors (zero gradients, zero blur halos)
 * - Zero CTA buttons (verification form already lives in the Hero)
 * - Exposed 1px architectural grid separating the 3 real ways to verify a certificate,
 *   paired with solid micro-specimens continuing the Nadia Kusuma · Studio Nusantara story.
 */
export async function VerifyShowcase() {
  const [t, qrSvg] = await Promise.all([getT(), specimenQrSvg()]);

  return (
    <section
      id="verify"
      aria-labelledby="check-title"
      className="border-y border-line bg-surface py-16 lg:py-24"
    >
      <Container>
        {/* Top Editorial Baseline Header */}
        <div className="grid grid-cols-1 gap-6 border-b border-line pb-10 lg:grid-cols-12 lg:items-end lg:gap-12 lg:pb-12">
          <div className="lg:col-span-7">
            <h2
              id="check-title"
              className="max-w-[18ch] text-balance text-[clamp(1.85rem,3vw,2.75rem)] font-bold leading-[1.06] tracking-[-0.035em] text-ink"
            >
              {t("landing.check.title")}
            </h2>
          </div>

          <div className="lg:col-span-5">
            <p className="max-w-[44ch] text-pretty text-base leading-relaxed text-ink-soft sm:text-[1.0625rem]">
              {t("landing.check.lead")}
            </p>
          </div>
        </div>

        {/* 3-Column Swiss Editorial Matrix */}
        <ol className="grid grid-cols-1 divide-y divide-line md:grid-cols-3 md:divide-x md:divide-y-0">
          {/* Column 01: Certificate number */}
          <li className="flex flex-col justify-between gap-8 py-8 md:py-10 md:pr-8 lg:pr-10">
            <div>
              <span className="font-mono text-xs font-bold tracking-[0.1em] text-brand">01</span>
              <h3 className="mt-3 text-lg font-bold tracking-[-0.02em] text-ink">
                {t("landing.check.method1Title")}
              </h3>
              <p className="mt-2 text-sm leading-[1.65] text-ink-soft sm:text-[0.9375rem]">
                {t("landing.check.byNumber")}
              </p>
            </div>

            <div
              aria-hidden="true"
              className="flex min-h-[104px] flex-col justify-center rounded-xl border border-line bg-paper p-4"
            >
              <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 py-2.5">
                <span className="inline-flex min-w-0 items-center gap-2">
                  <Hash className="size-3.5 shrink-0 text-brand" />
                  <span className="truncate font-mono text-xs font-semibold text-ink">
                    CTV-2026-0141
                  </span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[0.6875rem] font-semibold text-verified">
                  <span className="size-1.5 rounded-full bg-verified" />
                  {t("landing.check.result.valid")}
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2 text-xs text-ink-soft">
                <span className="truncate font-medium text-ink">Nadia Kusuma</span>
                <span className="truncate">Studio Nusantara</span>
              </div>
            </div>
          </li>

          {/* Column 02: Scan QR code */}
          <li className="flex flex-col justify-between gap-8 py-8 md:px-8 md:py-10 lg:px-10">
            <div>
              <span className="font-mono text-xs font-bold tracking-[0.1em] text-verified">
                02
              </span>
              <h3 className="mt-3 text-lg font-bold tracking-[-0.02em] text-ink">
                {t("landing.check.method2Title")}
              </h3>
              <p className="mt-2 text-sm leading-[1.65] text-ink-soft sm:text-[0.9375rem]">
                {t("landing.check.byQr")}
              </p>
            </div>

            <div
              aria-hidden="true"
              className="flex min-h-[104px] flex-col justify-center rounded-xl border border-line bg-paper p-4"
            >
              <div className="flex items-center gap-4">
                <div
                  className="theme-light size-16 shrink-0 overflow-hidden rounded-lg border border-line bg-paper p-1.5 [&_svg]:size-full"
                  style={{ width: 64, height: 64 }}
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                />
                <div className="min-w-0">
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-verified">
                    <span className="size-1.5 rounded-full bg-verified" />
                    {t("landing.check.result.valid")}
                  </p>
                  <p className="mt-1 truncate text-sm font-semibold text-ink">Nadia Kusuma</p>
                  <p className="mt-0.5 truncate font-mono text-[0.6875rem] text-ink-soft">
                    Studio Nusantara · 18 Aug 2026
                  </p>
                </div>
              </div>
            </div>
          </li>

          {/* Column 03: Public link */}
          <li className="flex flex-col justify-between gap-8 py-8 md:py-10 md:pl-8 lg:pl-10">
            <div>
              <span className="font-mono text-xs font-bold tracking-[0.1em] text-brand">03</span>
              <h3 className="mt-3 text-lg font-bold tracking-[-0.02em] text-ink">
                {t("landing.check.method3Title")}
              </h3>
              <p className="mt-2 text-sm leading-[1.65] text-ink-soft sm:text-[0.9375rem]">
                {t("landing.check.byLink")}
              </p>
            </div>

            <div
              aria-hidden="true"
              className="flex min-h-[104px] flex-col justify-center rounded-xl border border-line bg-paper p-4"
            >
              <div className="flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2.5">
                <Link2 className="size-3.5 shrink-0 text-brand" />
                <span className="truncate font-mono text-xs font-medium text-ink">
                  certivo.cloud/verify/CTV-2026-0141
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2 text-xs text-ink-soft">
                <span className="truncate">{t("landing.proof.files")}</span>
                <span className="shrink-0 font-mono font-semibold text-verified">HTTPS</span>
              </div>
            </div>
          </li>
        </ol>
      </Container>
    </section>
  );
}
