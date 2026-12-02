import { SearchX } from "lucide-react";
import Link from "next/link";
import { Container } from "@/components/site/Container";
import { getT } from "@/contexts/language/server";
import { VerifyForm } from "@/features/marketing";
import { notFoundReasons } from "../content";

/**
 * /cek/... for a number that is not (publicly) registered. Not an accusation of forgery: most of
 * the time it is a typo, so the page explains the likely causes and offers a new search.
 */
export async function CertificateNotFound() {
  const t = await getT();
  return (
    <>
      <div className="border-b border-line bg-surface">
        <Container className="py-12 lg:py-16">
          <span className="grid size-11 place-items-center rounded-full bg-ink/5 text-ink-soft">
            <SearchX className="size-5" aria-hidden="true" />
          </span>
          <h1 className="mt-5 max-w-3xl font-display text-[clamp(2rem,1.4rem+2vw,2.75rem)] font-bold leading-[1.1] tracking-[-0.01em] text-ink">
            {t("checkPage.notFound.title")}
          </h1>
          <p className="mt-3 max-w-[60ch] text-lg leading-relaxed text-ink-soft">
            {t("checkPage.notFound.lead")}
          </p>
          <div className="mt-8 max-w-xl">
            <VerifyForm
              labels={{
                label: t("checkPage.notFound.retry"),
                placeholder: t("searchPage.placeholder"),
                submit: t("landing.verify.submit"),
              }}
            />
          </div>
        </Container>
      </div>

      <Container className="grid gap-10 py-12 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-14 lg:py-16">
        <section aria-labelledby="not-found-reasons">
          <h2 id="not-found-reasons" className="text-lg font-semibold text-ink">
            {t("checkPage.notFound.reasons")}
          </h2>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {notFoundReasons.map((reason) => (
              <li key={reason.title} className="py-4">
                <p className="font-semibold text-ink">{t(reason.title)}</p>
                <p className="mt-1 leading-relaxed text-ink-soft">{t(reason.text)}</p>
              </li>
            ))}
          </ul>
        </section>

        <aside
          aria-labelledby="not-found-doubt"
          className="rounded-2xl border border-line p-5 sm:p-6 lg:self-start"
        >
          <h2 id="not-found-doubt" className="text-lg font-semibold text-ink">
            {t("checkPage.notFound.doubt.title")}
          </h2>
          <p className="mt-2 leading-relaxed text-ink-soft">{t("checkPage.notFound.doubt.text")}</p>
          <Link
            href="/faq#penerima"
            className="mt-4 inline-block font-semibold text-brand-strong underline-offset-4 hover:underline"
          >
            {t("checkPage.notFound.help")}
          </Link>
        </aside>
      </Container>
    </>
  );
}
