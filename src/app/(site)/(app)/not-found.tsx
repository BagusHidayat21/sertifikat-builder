import type { Metadata } from "next";
import Link from "next/link";
import { LayoutDashboard } from "lucide-react";
import { StatusMessage } from "@/components/site/StatusMessage";
import { buttonStyles } from "@/components/site/button-styles";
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
      homeLabel={t("status.goDashboard")}
      homeHref="/dashboard"
      links={[
        { href: "/dashboard", label: t("status.linkDashboard") },
        { href: "/my-certificates", label: t("app.personal.myCerts") },
        { href: "/search", label: t("status.linkVerify") },
        { href: "/faq", label: t("status.linkFaq") },
      ]}
    >
      <Link href="/" className={buttonStyles({ variant: "secondary", size: "sm" })}>
        <LayoutDashboard aria-hidden="true" />
        {t("status.goHome")}
      </Link>
    </StatusMessage>
  );
}
