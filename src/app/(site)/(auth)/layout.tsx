import Link from "next/link";
import { LanguageToggle } from "@/components/site/LanguageToggle";
import { Logo } from "@/components/site/Logo";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { getT } from "@/contexts/language/server";
import { AuthShowcase } from "@/features/marketing";

/**
 * Sign-in, sign-up, password and invite pages: a lean frame without the site menu, so the form is
 * the only thing to do. The form sits on the left; large screens show the example certificate on
 * the right.
 */
export default async function AuthLayout({ children }: LayoutProps<"/">) {
  const t = await getT();
  const footerLink = "transition-colors hover:text-ink";

  return (
    <div className="grid min-h-dvh grid-cols-1 lg:grid-cols-2">
      <div className="flex min-h-dvh min-w-0 flex-col px-5 py-4 sm:px-10">
        <header className="flex h-12 items-center justify-between">
          <Logo label={t("site.logo.home")} />
          <div className="flex items-center gap-1">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </header>

        <main id="konten" className="flex flex-1 items-center py-8">
          <div className="mx-auto w-full max-w-sm">{children}</div>
        </main>

        <footer className="flex flex-wrap gap-x-6 gap-y-2 py-2 text-sm text-ink-soft">
          <Link href="/" className={footerLink}>
            {t("authPage.backHome")}
          </Link>
          <Link href="/search" className={footerLink}>
            {t("site.nav.verify")}
          </Link>
          <Link href="/faq" className={footerLink}>
            {t("site.nav.faq")}
          </Link>
        </footer>
      </div>
      <AuthShowcase />
    </div>
  );
}
