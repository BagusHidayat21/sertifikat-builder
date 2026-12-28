import type { Metadata } from "next";
import Link from "next/link";
import { Home, LayoutDashboard } from "lucide-react";
import { StatusFrame } from "@/components/site/StatusFrame";
import { StatusMessage } from "@/components/site/StatusMessage";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "404", robots: { index: false } };

export default async function NotFound() {
  const t = await getT();
  const year = new Date().getFullYear();

  return (
    <StatusFrame
      logoHref="/dashboard"
      logoLabel={t("app.logoLabel")}
      topAction={{ href: "/dashboard", label: t("status.linkDashboard") }}
      footerText={t("status.footerCopyright", { year })}
    >
      <StatusMessage
        code="404"
        variant="not-found"
        layout="standalone"
        badge={t("status.notFound.badge")}
        title={t("status.notFound.title")}
        description={t("status.notFound.description")}
        actions={
          <>
            <Link
              href="/dashboard"
              className={cn(buttonStyles({ variant: "primary", size: "md" }), "w-full sm:w-auto")}
            >
              <LayoutDashboard aria-hidden="true" />
              {t("status.goDashboard")}
            </Link>
            <Link
              href="/"
              className={cn(buttonStyles({ variant: "secondary", size: "md" }), "w-full sm:w-auto")}
            >
              <Home aria-hidden="true" />
              {t("status.goHome")}
            </Link>
          </>
        }
        guidanceTitle={t("status.guidanceTitle")}
        hints={[
          t("status.notFound.hintAccess"),
          t("status.notFound.hintUrl"),
          t("status.notFound.hintVerify"),
        ]}
        quickLinksLabel={t("status.quickLinksLabel")}
        links={[
          { href: "/dashboard", label: t("status.linkDashboard"), icon: "dashboard" },
          { href: "/my-certificates", label: t("app.personal.myCerts"), icon: "certificates" },
          { href: "/search", label: t("status.linkVerify"), icon: "verify" },
          { href: "/faq", label: t("status.linkFaq"), icon: "faq" },
        ]}
      />
    </StatusFrame>
  );
}
