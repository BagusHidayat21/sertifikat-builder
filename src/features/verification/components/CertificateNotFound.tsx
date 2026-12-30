import { ArrowUpRight, SearchX } from "lucide-react";
import Link from "next/link";
import { Container } from "@/components/site/Container";
import { getT } from "@/contexts/language/server";
import { VerifyForm } from "@/features/marketing";
import { notFoundReasons } from "../content";

/**
 * /verify/... for a number that is not (publicly) registered.
 * Clean flat editorial layout (zero gradients, zero decorative canvas):
 * - Top 12-col split: heading + retry lookup capsule on left, calm advisory card on right
 * - Bottom 3-column horizontal list of possible causes
 */
export async function CertificateNotFound() {
  const t = await getT();
  return (
    <>
      <section aria-labelledby="cert-not-found-title" className="border-b border-line bg-paper">
        <Container className="py-10 sm:py-14">
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-7">
              <span className="inline-flex size-10 items-center justify-center rounded-xl bg-warning/10 text-warning">
                <SearchX className="size-5" aria-hidden="true" />
              </span>

              <h1
                id="cert-not-found-title"
                className="mt-4 max-w-[18ch] text-balance text-[clamp(1.9rem,3.2vw,2.75rem)] font-bold leading-[1.08] tracking-[-0.035em] text-ink"
              >
                {t("checkPage.notFound.title")}
              </h1>

              <p className="mt-3 max-w-[54ch] text-pretty text-sm leading-relaxed text-ink-soft sm:text-base">
                {t("checkPage.notFound.lead")}
              </p>

              <div className="mt-6 max-w-[540px]">
                <VerifyForm
                  labels={{
                    label: t("checkPage.notFound.retry"),
                    placeholder: t("searchPage.placeholder"),
                    submit: t("landing.verify.submit"),
                  }}
                />
              </div>
            </div>

            <aside
              aria-labelledby="not-found-doubt"
              className="rounded-xl border border-line bg-surface p-5 sm:p-6 lg:col-span-5"
            >
              <h2
                id="not-found-doubt"
                className="text-base font-bold tracking-[-0.015em] text-ink"
              >
                {t("checkPage.notFound.doubt.title")}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                {t("checkPage.notFound.doubt.text")}
              </p>
              <Link
                href="/faq#recipients"
                className="group mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-strong underline-offset-4 hover:underline"
              >
                <span>{t("checkPage.notFound.help")}</span>
                <ArrowUpRight
                  aria-hidden="true"
                  className="size-4 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                />
              </Link>
            </aside>
          </div>
        </Container>
      </section>

      <section aria-labelledby="not-found-reasons" className="bg-surface py-10 sm:py-12">
        <Container>
          <h2
            id="not-found-reasons"
            className="text-base font-bold tracking-[-0.015em] text-ink sm:text-lg"
          >
            {t("checkPage.notFound.reasons")}
          </h2>

          <ol className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-8">
            {notFoundReasons.map((reason, idx) => (
              <li key={reason.title} className="border-t border-line pt-4">
                <span className="font-mono text-xs font-semibold tabular-nums text-brand">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-2 text-sm font-semibold text-ink sm:text-[0.9375rem]">
                  {t(reason.title)}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{t(reason.text)}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>
    </>
  );
}
