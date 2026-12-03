import type { Metadata } from "next";
import { getT } from "@/contexts/language/server";
import { TemplatesContent } from "@/features/templates/components/library/TemplatesContent";
import { requireOrganization } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("app.templates.newTitle") };
}

/** The template list with the "new template" dialog already open (linked from the overview). */
export default async function NewTemplatePage({ params }: PageProps<"/org/[org]/template/baru">) {
  const { org } = await params;
  const organization = await requireOrganization(org);
  return <TemplatesContent organization={organization} q="" openNew />;
}
