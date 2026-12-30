import Link from "next/link";
import { ArrowUpRight, ScanSearch, Sparkles } from "lucide-react";
import { Container } from "@/components/site/Container";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";
import { cn } from "@/lib/utils";
import { faqGroups } from "../content";
import { FaqBrowser } from "./FaqBrowser";

/**
 * /faq: Hero-grade search & directory header, sticky Swiss FAQ groups, and a clean 2-column
 * architectural next-step band (zero gradients, zero redundant shadow boxes).
 */
export async function FaqContent() {
  const t = await getT();

  const groups = faqGroups.map(({ id, icon: Icon, title, intro, items }) => ({
    id,
    title: t(title),
    intro: t(intro),
    count: t("faqPage.groupCount", { count: items.length }),
    icon: <Icon aria-hidden="true" />,
    items: items.map((item) => ({ question: t(item.question), answer: t(item.answer) })),
  }));

  const next = [
    {
      icon: ScanSearch,
      tone: "verified" as const,
      title: t("faqPage.more.check.title"),
      body: t("faqPage.more.check.body"),
      href: "/search" as const,
      link: t("site.nav.verify"),
      variant: "secondary" as const,
    },
    {
      icon: Sparkles,
      tone: "brand" as const,
      title: t("faqPage.more.issue.title"),
      body: t("faqPage.more.issue.body"),
      href: "/register" as const,
      link: t("site.account.signUp"),
      variant: "primary" as const,
    },
  ];

  return (
    <>
      <FaqBrowser
        heroTitle={t("faqPage.title")}
        heroLead={t("faqPage.lead")}
        groups={groups}
        labels={{
          search: t("faqPage.searchLabel"),
          placeholder: t("faqPage.searchPlaceholder"),
          clear: t("faqPage.searchClear"),
          groupsNav: t("faqPage.groupsNav"),
          count: t("faqPage.searchCount"),
          empty: t("faqPage.searchEmpty"),
        }}
      />

      {/* Closing Next-Step Architectural Split Band */}
      <section
        aria-labelledby="faq-more"
        className="border-t border-line bg-surface py-12 sm:py-16"
      >
        <Container>
          <h2
            id="faq-more"
            className="text-balance text-[clamp(1.5rem,2.4vw,2rem)] font-bold leading-[1.1] tracking-[-0.03em] text-ink"
          >
            {t("faqPage.more.title")}
          </h2>

          <ul className="mt-7 grid grid-cols-1 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-paper md:grid-cols-2 md:divide-x md:divide-y-0">
            {next.map(({ icon: Icon, tone, title, body, href, link, variant }) => (
              <li
                key={href}
                className="flex flex-col justify-between gap-6 p-6 sm:p-8"
              >
                <div className="flex items-start gap-4">
                  <span
                    className={cn(
                      "grid size-10 shrink-0 place-items-center rounded-xl",
                      tone === "verified"
                        ? "bg-verified/10 text-verified"
                        : "bg-brand/10 text-brand",
                    )}
                  >
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold tracking-[-0.02em] text-ink sm:text-[1.0625rem]">
                      {title}
                    </h3>
                    <p className="mt-1.5 max-w-[44ch] text-sm leading-relaxed text-ink-soft sm:text-[0.9375rem]">
                      {body}
                    </p>
                  </div>
                </div>

                <div>
                  <Link
                    href={href}
                    className={buttonStyles({
                      variant,
                      size: "md",
                      className: cn(
                        "group h-10 rounded-full px-5 text-sm",
                        variant === "primary" &&
                          "shadow-[0_2px_4px_rgb(var(--c-brand-strong)/0.25),0_12px_24px_-12px_rgb(var(--c-brand-strong)/0.5)]",
                      ),
                    })}
                  >
                    <span>{link}</span>
                    <ArrowUpRight
                      aria-hidden="true"
                      className="size-4 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </Container>
      </section>
    </>
  );
}
