import Link from "next/link";
import { LanguageToggle } from "@/components/site/LanguageToggle";
import { Logo } from "@/components/site/Logo";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { getT } from "@/contexts/language/server";
import { AuthShowcase } from "@/features/marketing";

/**
 * Centered floating split-shell auth layout over a subtle architectural grid canvas:
 * Left: Clean single-surface pure-white form workspace with header controls and compact footer.
 * Right (lg+): Clean inset rounded architectural photograph panel.
 */
export default async function AuthLayout({ children }: LayoutProps<"/">) {
  const t = await getT();
  const footerLink = "transition-colors hover:text-brand-strong";

  return (
    <div
      className="relative flex min-h-dvh w-full items-center justify-center bg-surface p-3 text-ink sm:p-6 lg:p-8"
      style={{
        backgroundImage:
          "linear-gradient(to right, rgb(var(--c-line) / 0.42) 1px, transparent 1px), linear-gradient(to bottom, rgb(var(--c-line) / 0.42) 1px, transparent 1px)",
        backgroundSize: "56px 56px",
      }}
    >
      <div className="grid w-full max-w-[1160px] grid-cols-1 overflow-hidden rounded-[24px] border border-line bg-paper sm:rounded-[28px] lg:min-h-[min(86dvh,740px)] lg:grid-cols-2">
        <div className="flex min-w-0 flex-col justify-between px-6 py-6 sm:px-10 sm:py-8 lg:px-12 lg:py-8">
          <header className="flex h-9 items-center justify-between">
            <Logo label={t("site.logo.home")} />
            <div className="flex items-center gap-1">
              <LanguageToggle />
              <ThemeToggle />
            </div>
          </header>

          <main id="konten" className="my-auto flex w-full flex-col items-center py-8 sm:py-10">
            <div className="w-full max-w-[360px]">{children}</div>
          </main>

          <footer className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-ink-soft">
            <Link href="/" className={footerLink}>
              {t("authPage.backHome")}
            </Link>
            <span className="size-1 rounded-full bg-line" aria-hidden="true" />
            <Link href="/search" className={footerLink}>
              {t("site.nav.verify")}
            </Link>
            <span className="size-1 rounded-full bg-line" aria-hidden="true" />
            <Link href="/faq" className={footerLink}>
              {t("site.nav.faq")}
            </Link>
          </footer>
        </div>

        <AuthShowcase />
      </div>
    </div>
  );
}
