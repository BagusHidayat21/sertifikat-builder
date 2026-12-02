import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { Container } from "@/components/site/Container";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";
import { specimenRows, verifyMethods } from "../../content";
import { SectionHeading } from "./SectionHeading";

/** How recipients and employers check a certificate, with a picture of the result page. */
export async function VerifyShowcase() {
  const t = await getT();
  const example = specimenRows[2];
  const details = [
    { label: t("landing.check.result.recipient"), value: example.name },
    { label: t("landing.check.result.issuer"), value: t("landing.specimen.issuer") },
    { label: t("landing.check.result.issued"), value: t("landing.check.result.issuedValue") },
    { label: t("landing.check.result.number"), value: example.number },
  ];

  return (
    <section id="cek" aria-labelledby="check-title" className="bg-surface py-20 lg:py-28">
      <Container className="grid items-center gap-14 lg:grid-cols-2 lg:gap-20">
        <div>
          <SectionHeading
            id="check-title"
            title={t("landing.check.title")}
            lead={t("landing.check.lead")}
          />
          <ul className="mt-8 space-y-4">
            {verifyMethods.map(({ icon: Icon, text }) => (
              <li key={text} className="flex gap-3 text-ink">
                <Icon className="mt-0.5 size-5 shrink-0 text-brand-strong" aria-hidden="true" />
                <span className="leading-relaxed">{t(text)}</span>
              </li>
            ))}
          </ul>
          <Link
            href="/search"
            className={buttonStyles({ variant: "secondary", size: "lg", className: "mt-10" })}
          >
            {t("site.nav.verify")}
          </Link>
        </div>

        <figure className="mx-auto w-full max-w-md">
          <div className="rounded-2xl border border-line bg-paper p-6 shadow-[0_20px_40px_-20px_rgb(14_42_71/0.3)] sm:p-8">
            <p className="inline-flex items-center gap-2 rounded-full bg-verified/10 px-3 py-1 text-sm font-semibold text-verified">
              <BadgeCheck className="size-4" aria-hidden="true" />
              {t("landing.check.result.valid")}
            </p>
            <p className="mt-5 font-display text-2xl font-bold text-ink">
              {t("landing.specimen.title")}
            </p>
            <dl className="mt-6 divide-y divide-line border-y border-line">
              {details.map((item) => (
                <div key={item.label} className="flex justify-between gap-4 py-3 text-sm">
                  <dt className="text-ink-soft">{item.label}</dt>
                  <dd className="text-right font-medium text-ink">{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <figcaption className="mt-3 text-center text-sm text-ink-soft">
            {t("landing.check.result.caption")}
          </figcaption>
        </figure>
      </Container>
    </section>
  );
}
