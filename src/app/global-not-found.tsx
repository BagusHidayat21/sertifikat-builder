import type { Metadata } from "next";
import Link from "next/link";
import { Home, ScanSearch } from "lucide-react";
import "./(site)/site.css";
import { StatusFrame } from "@/components/site/StatusFrame";
import { StatusMessage } from "@/components/site/StatusMessage";
import { ThemeInitScript } from "@/components/site/ThemeInitScript";
import { buttonStyles } from "@/components/site/button-styles";
import { siteFontVariables } from "@/components/site/fonts";
import { getLanguage, getT } from "@/contexts/language/server";
import { cn } from "@/lib/utils";

/**
 * 404 for URLs that match no route at all.
 * Brings its own <html>, fonts, stylesheet (experimental.globalNotFound), and minimal top bar.
 */
export const metadata: Metadata = { title: "404 | Certify", robots: { index: false } };

export default async function GlobalNotFound() {
  const [t, language] = await Promise.all([getT(), getLanguage()]);
  const year = new Date().getFullYear();

  return (
    <html lang={language} suppressHydrationWarning>
      <head>
        <ThemeInitScript />
      </head>
      <body className={siteFontVariables}>
        <StatusFrame
          logoHref="/"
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
                  href="/"
                  className={cn(
                    buttonStyles({ variant: "primary", size: "md" }),
                    "w-full sm:w-auto",
                  )}
                >
                  <Home aria-hidden="true" />
                  {t("status.goHome")}
                </Link>
                <Link
                  href="/search"
                  className={cn(
                    buttonStyles({ variant: "secondary", size: "md" }),
                    "w-full sm:w-auto",
                  )}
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
        </StatusFrame>
      </body>
    </html>
  );
}
