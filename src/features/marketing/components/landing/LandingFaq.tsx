import Link from "next/link";
import { Container } from "@/components/site/Container";
import { getT } from "@/contexts/language/server";
import { faqs } from "../../content";
import { FaqList } from "../FaqList";
import { SectionHeading } from "./SectionHeading";

/** Short FAQ on the home page; the full list is on /faq. */
export async function LandingFaq() {
  const t = await getT();

  return (
    <section aria-labelledby="faq-title" className="border-t border-line py-14 lg:py-20">
      <Container className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-14">
        <div>
          <SectionHeading id="faq-title" title={t("landing.faq.title")} />
          <Link
            href="/faq"
            className="mt-6 inline-block font-semibold text-brand-strong underline-offset-4 hover:underline"
          >
            {t("landing.faq.more")}
          </Link>
        </div>
        <FaqList
          items={faqs.map((faq) => ({ question: t(faq.question), answer: t(faq.answer) }))}
        />
      </Container>
    </section>
  );
}
