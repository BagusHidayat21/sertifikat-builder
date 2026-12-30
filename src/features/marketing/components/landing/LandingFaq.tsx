import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Container } from "@/components/site/Container";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";
import { cn } from "@/lib/utils";
import { faqGroups, faqs } from "../../content";
import { FaqList } from "../FaqList";

/**
 * Editorial FAQ section on the landing page (#faq):
 * - Left 5 cols (sticky): sharp Hero-scale H2, concise lead, exposed 3-topic jump index to /faq,
 *   and a Hero-matching pill CTA
 * - Right 7 cols: Swiss-indexed native accordion ledger (01..05) with 1px hairlines and zero gradients
 */
export async function LandingFaq() {
  const t = await getT();

  return (
    <section
      id="faq"
      aria-labelledby="faq-title"
      className="border-t border-line bg-paper py-16 lg:py-24"
    >
      <Container>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start lg:gap-14">
          {/* Left 5 Cols: Sticky Editorial Heading, Topic Directory, and Pill CTA */}
          <div className="lg:sticky lg:top-[calc(var(--site-header-height)+2rem)] lg:col-span-5">
            <h2
              id="faq-title"
              className="max-w-[16ch] text-balance text-[clamp(1.85rem,3vw,2.75rem)] font-bold leading-[1.06] tracking-[-0.035em] text-ink"
            >
              {t("landing.faq.title")}
            </h2>

            <p className="mt-4 max-w-[42ch] text-pretty text-base leading-relaxed text-ink-soft sm:text-[1.0625rem]">
              {t("faqPage.lead")}
            </p>

            {/* Exposed 1px Topic Index Linking Directly into /faq Sections */}
            <ul className="mt-7 divide-y divide-line border-y border-line">
              {faqGroups.map(({ id, icon: Icon, title, items }) => {
                const isRecipients = id === "recipients";
                return (
                  <li key={id}>
                    <Link
                      href={`/faq#${id}`}
                      className="group flex items-center justify-between gap-3 py-3 text-sm transition-colors hover:text-brand-strong"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-lg",
                            isRecipients
                              ? "bg-verified/10 text-verified"
                              : "bg-brand/10 text-brand",
                          )}
                        >
                          <Icon className="size-4" aria-hidden="true" />
                        </span>
                        <span className="truncate font-semibold text-ink transition-colors group-hover:text-brand-strong">
                          {t(title)}
                        </span>
                      </span>

                      <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-xs text-ink-soft transition-colors group-hover:text-brand-strong">
                        <span>{t("faqPage.groupCount", { count: items.length })}</span>
                        <ArrowUpRight
                          aria-hidden="true"
                          className="size-3.5 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                        />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="mt-7">
              <Link
                href="/faq"
                className={buttonStyles({
                  variant: "secondary",
                  size: "lg",
                  className: "group h-11 rounded-full border-line bg-paper px-6 text-sm",
                })}
              >
                <span>{t("landing.faq.more")}</span>
                <ArrowUpRight
                  aria-hidden="true"
                  className="size-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                />
              </Link>
            </div>
          </div>

          {/* Right 7 Cols: Indexed FAQ Ledger */}
          <div className="lg:col-span-7">
            <FaqList
              items={faqs.map((faq) => ({ question: t(faq.question), answer: t(faq.answer) }))}
            />
          </div>
        </div>
      </Container>
    </section>
  );
}
