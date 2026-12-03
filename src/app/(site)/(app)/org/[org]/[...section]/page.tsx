import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getT } from "@/contexts/language/server";
import { SectionMoving, movingSections } from "@/components/app/SectionMoving";
import { requireOrganization } from "@/lib/auth/session";

/**
 * TEMPORARY (R5): sections whose new page is not built yet show where to find them in the old
 * dashboard. Real pages (e.g. /org/[org]/template) take precedence over this catch-all; it is
 * deleted together with (legacy) in phase D8.
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("app.moving.title") };
}

export default async function MovingSectionPage({ params }: PageProps<"/org/[org]/[...section]">) {
  const { org, section } = await params;
  const organization = await requireOrganization(org);
  const moving = movingSections[section[0]];
  if (!moving) notFound();
  return <SectionMoving organization={organization} section={moving} />;
}
