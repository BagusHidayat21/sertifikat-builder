import Link from "next/link";
import { Plus } from "lucide-react";
import { Container } from "@/components/site/Container";
import { getT } from "@/contexts/language/server";
import { faqs } from "../../content";
import { SectionHeading } from "./SectionHeading";

/**
 * Smooth open and close for <details>, in browsers that support `::details-content` and
 * `interpolate-size` (Chrome/Edge 131+, Safari 18.4+). Other browsers open it instantly.
 */
const SMOOTH_DETAILS = [
  "[interpolate-size:allow-keywords]",
  "[&::details-content]:h-0 [&::details-content]:overflow-hidden [&::details-content]:opacity-0",
  "[&::details-content]:[transition:height_250ms_ease-out,opacity_250ms_ease-out,content-visibility_250ms_allow-discrete]",
  "[&[open]::details-content]:h-auto [&[open]::details-content]:opacity-100",
  "motion-reduce:[&::details-content]:transition-none",
].join(" ");

/** Short FAQ. Native <details>, so it opens and closes without JavaScript. */
export async function LandingFaq() {
  const t = await getT();

  return (
    <section aria-labelledby="faq-title" className="border-t border-line py-20 lg:py-28">
      <Container className="grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
        <div>
          <SectionHeading id="faq-title" title={t("landing.faq.title")} />
          <Link
            href="/faq"
            className="mt-6 inline-block font-semibold text-brand-strong underline-offset-4 hover:underline"
          >
            {t("landing.faq.more")}
          </Link>
        </div>

        <div className="border-t border-line">
          {faqs.map((faq) => (
            <details key={faq.question} className={`group border-b border-line ${SMOOTH_DETAILS}`}>
              <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-5 text-left font-semibold text-ink transition-colors hover:text-brand-strong [&::-webkit-details-marker]:hidden">
                {t(faq.question)}
                <Plus
                  className="mt-0.5 size-5 shrink-0 text-ink-soft transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none"
                  aria-hidden="true"
                />
              </summary>
              <p className="max-w-[60ch] pb-6 leading-relaxed text-ink-soft">{t(faq.answer)}</p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}
