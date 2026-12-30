import type { Metadata } from "next";
import Link from "next/link";
import { Home, ScanSearch } from "lucide-react";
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
      layout="embedded"
      badge={t("status.notFound.badge")}
      title={t("status.notFound.title")}
      description={t("status.notFound.description")}
      actions={
        <>
          <Link
            href="/"
            className={buttonStyles({ variant: "primary", size: "md" })}
          >
            <Home aria-hidden="true" />
            {t("status.goHome")}
          </Link>
          <Link
            href="/search"
            className={buttonStyles({ variant: "secondary", size: "md" })}
          >
            <ScanSearch aria-hidden="true" />
            {t("status.linkVerify")}
          </Link>
        </>
      }
      guidanceTitle={t("status.guidanceTitle")}
      hints={[
        t("status.notFound.hintUrl"),
        t("status.notFound.hintAccess"),
        t("status.notFound.hintVerify"),
      ]}
      quickLinksLabel={t("status.quickLinksLabel")}
      links={[
        { href: "/", label: t("status.linkHome"), icon: "home" },
        { href: "/search", label: t("status.linkVerify"), icon: "verify" },
        { href: "/dashboard", label: t("status.linkDashboard"), icon: "dashboard" },
        { href: "/faq", label: t("status.linkFaq"), icon: "faq" },
      ]}
    />
  );
}
