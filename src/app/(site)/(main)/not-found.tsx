import type { Metadata } from "next";
import { StatusMessage } from "@/components/site/StatusMessage";
import { getT } from "@/contexts/language/server";

export const metadata: Metadata = { title: "404", robots: { index: false } };

export default async function NotFound() {
  const t = await getT();
  return (
    <StatusMessage
      code="404"
      variant="not-found"
      badge={t("status.notFound.badge")}
      title={t("status.notFound.title")}
      description={t("status.notFound.description")}
      homeLabel={t("status.goHome")}
      links={[
        { href: "/", label: t("status.linkHome") },
        { href: "/search", label: t("status.linkVerify") },
        { href: "/dashboard", label: t("status.linkDashboard") },
        { href: "/about", label: t("status.linkAbout") },
        { href: "/faq", label: t("status.linkFaq") },
      ]}
    />
  );
}
