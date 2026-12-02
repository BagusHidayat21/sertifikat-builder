import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import "./site.css";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { ThemeInitScript } from "@/components/site/ThemeInitScript";
import { siteFontVariables } from "@/components/site/fonts";
import { ServiceWorkerRegister } from "@/components/shared/ServiceWorkerRegister";
import { AuthProvider } from "@/contexts/AuthContext";
import { LanguageProvider } from "@/contexts/language";
import { getLanguage, getT } from "@/contexts/language/server";
import { LoginModal } from "@/features/auth/components/LoginModal";
import { getSiteUrl } from "@/lib/utils/site-url";

/**
 * Root layout of the redesigned site. Pages that are not redesigned yet live under (legacy),
 * which has its own root layout and stylesheet. Rules: docs/DESIGN_SYSTEM.md.
 */

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    metadataBase: new URL(getSiteUrl()),
    title: { template: "%s | Certify", default: "Certify" },
    description: t("landing.meta.description"),
    applicationName: "Certify",
    icons: { icon: "/favicon.png", apple: "/icons/apple-touch-icon.png" },
    appleWebApp: { capable: true, title: "Certify", statusBarStyle: "default" },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#127FE8",
};

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const language = await getLanguage();
  const t = await getT();

  return (
    <html lang={language} suppressHydrationWarning>
      <head>
        <ThemeInitScript />
      </head>
      <body className={siteFontVariables}>
        <LanguageProvider initialLanguage={language}>
          <AuthProvider>
            <a
              href="#konten"
              className="sr-only rounded-md bg-brand-strong px-4 py-2 text-brand-on focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50"
            >
              {t("site.skipToContent")}
            </a>
            <SiteHeader />
            <main id="konten">{children}</main>
            <SiteFooter />
            <LoginModal />
            <Toaster position="top-right" richColors duration={3000} />
          </AuthProvider>
        </LanguageProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
