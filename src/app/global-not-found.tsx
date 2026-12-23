import type { Metadata } from "next";
import Link from "next/link";
import "./(site)/site.css";
import { Logo } from "@/components/site/Logo";
import { StatusMessage } from "@/components/site/StatusMessage";
import { ThemeInitScript } from "@/components/site/ThemeInitScript";
import { buttonStyles } from "@/components/site/button-styles";
import { siteFontVariables } from "@/components/site/fonts";
import { getLanguage, getT } from "@/contexts/language/server";

/**
 * 404 for URLs that match no route at all.
 * Brings its own <html>, fonts, stylesheet (experimental.globalNotFound), and minimal top bar.
 */
export const metadata: Metadata = { title: "404 | Certify", robots: { index: false } };

export default async function GlobalNotFound() {
  const [t, language] = await Promise.all([getT(), getLanguage()]);
  return (
    <html lang={language} suppressHydrationWarning>
      <head>
        <ThemeInitScript />
      </head>
      <body className={siteFontVariables}>
        <div className="flex min-h-dvh flex-col bg-paper text-ink">
          <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-paper/90 px-4 backdrop-blur-md sm:px-6">
            <Logo label={t("app.logoLabel")} href="/" />
            <div className="flex items-center gap-2">
              <Link href="/search" className={buttonStyles({ variant: "ghost", size: "sm" })}>
                {t("status.linkVerify")}
              </Link>
              <Link
                href="/dashboard"
                className={buttonStyles({ variant: "secondary", size: "sm" })}
              >
                {t("status.linkDashboard")}
              </Link>
            </div>
          </header>

          <main className="flex flex-1 flex-col">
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
          </main>
        </div>
      </body>
    </html>
  );
}
