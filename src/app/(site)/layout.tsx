import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import "./site.css";
import { SilenceConsole } from "@/components/site/SilenceConsole";
import { ThemeInitScript } from "@/components/site/ThemeInitScript";
import { ThemeRestore } from "@/components/site/ThemeRestore";
import { TimezoneSync } from "@/components/site/TimezoneSync";
import { siteFontVariables } from "@/components/site/fonts";
import { ServiceWorkerRegister } from "@/components/shared/ServiceWorkerRegister";
import { AuthProvider } from "@/contexts/AuthContext";
import { LanguageProvider } from "@/contexts/language";
import { getLanguage, getT } from "@/contexts/language/server";
import { getSiteUrl } from "@/lib/utils/site-url";

/**
 * Root layout of the redesigned site: <html>, fonts, theme and the providers every page needs.
 * The page chrome lives one level down:
 * - (main)/layout.tsx: header + footer, for content pages (/, /faq, /search, /cek, ...)
 * - (auth)/layout.tsx: a lean frame for sign-in, sign-up and password pages
 * - (app)/layout.tsx: authenticated dashboard and organization pages
 * Rules: docs/DESIGN_SYSTEM.md.
 */

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    metadataBase: new URL(getSiteUrl()),
    title: { template: "%s | Certivo", default: "Certivo" },
    description: t("landing.meta.description"),
    applicationName: "Certivo",
    icons: {
      icon: [
        { url: "/favicon.svg", type: "image/svg+xml" },
        { url: "/favicon.png", type: "image/png" },
      ],
      apple: "/icons/apple-touch-icon.png",
    },
    appleWebApp: { capable: true, title: "Certivo", statusBarStyle: "default" },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1D4ED8",
};

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const language = await getLanguage();
  const t = await getT();

  // data-scroll-behavior: Next.js turns smooth scrolling off while it moves to a new page, so the
  // new page opens at the top at once instead of gliding up from where the old one was.
  return (
    <html lang={language} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <ThemeInitScript />
      </head>
      <body className={siteFontVariables}>
        <ThemeRestore />
        <TimezoneSync />
        <SilenceConsole />
        <LanguageProvider initialLanguage={language}>
          <AuthProvider>
            <a
              href="#konten"
              className="sr-only rounded-md bg-brand-strong px-4 py-2 text-brand-on focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50"
            >
              {t("site.skipToContent")}
            </a>
            {children}
            <Toaster position="top-right" richColors duration={3000} />
          </AuthProvider>
        </LanguageProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
