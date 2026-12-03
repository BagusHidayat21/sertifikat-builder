import type { Metadata } from "next";
import "./(site)/site.css";
import { StatusMessage } from "@/components/site/StatusMessage";
import { ThemeInitScript } from "@/components/site/ThemeInitScript";
import { siteFontVariables } from "@/components/site/fonts";
import { getLanguage, getT } from "@/contexts/language/server";

/**
 * 404 for URLs that match no route at all. The app has two root layouts ((site) and (legacy)),
 * so this page brings its own <html>, fonts and stylesheet (experimental.globalNotFound).
 */

export const metadata: Metadata = { title: "404 | Certify", robots: { index: false } };

export default async function GlobalNotFound() {
  const t = await getT();
  return (
    <html lang={await getLanguage()} suppressHydrationWarning>
      <head>
        <ThemeInitScript />
      </head>
      <body className={siteFontVariables}>
        <main>
          <StatusMessage
            code="404"
            title={t("status.notFound.title")}
            description={t("status.notFound.description")}
            homeLabel={t("status.goHome")}
          />
        </main>
      </body>
    </html>
  );
}
