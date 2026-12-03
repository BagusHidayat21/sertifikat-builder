import type { Metadata } from "next";
import { getLanguage, getT } from "@/contexts/language/server";
import {
  ClosingCta,
  FeatureTabs,
  Hero,
  HowItWorks,
  LandingFaq,
  ProofStrip,
  UseCases,
  VerifyShowcase,
} from "@/features/marketing";
import { getSiteUrl } from "@/lib/utils/site-url";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: { absolute: t("landing.meta.title") },
    description: t("landing.meta.description"),
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      siteName: "Certify",
      title: t("landing.meta.title"),
      description: t("landing.meta.description"),
      url: "/",
    },
  };
}

export default async function HomePage() {
  const t = await getT();
  const language = await getLanguage();

  // Structured data for search engines. Only our own constant text, escaped as the Next.js guide shows.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Certify",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: getSiteUrl(),
    inLanguage: language,
    description: t("landing.meta.description"),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <Hero />
      <ProofStrip />
      <HowItWorks />
      <FeatureTabs />
      <VerifyShowcase />
      <UseCases />
      <LandingFaq />
      <ClosingCta />
    </>
  );
}
