import type { Metadata } from "next";
import { getT } from "@/contexts/language/server";
import { FaqContent } from "@/features/marketing";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("faqPage.metaTitle"), description: t("faqPage.lead") };
}

export default function FaqPage() {
  return <FaqContent />;
}
