import type { Metadata } from "next";
import { getT } from "@/contexts/language/server";
import { AboutContent } from "@/features/marketing";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("aboutPage.metaTitle"), description: t("aboutPage.lead") };
}

export default function AboutPage() {
  return <AboutContent />;
}
