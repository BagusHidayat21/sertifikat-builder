import Link from "next/link";
import { getT } from "@/contexts/language/server";
import { AccountActions } from "./AccountActions";
import { Container } from "./Container";
import { LanguageToggle } from "./LanguageToggle";
import { Logo } from "./Logo";
import { MobileNav } from "./MobileNav";
import { headerNav } from "./nav";
import { ThemeToggle } from "./ThemeToggle";

/**
 * Top bar of every (site) page. Menu items come from `headerNav` in ./nav.ts.
 *
 * Fixed, not sticky, on purpose: html has `scroll-padding-top` (so #anchors and keyboard focus
 * are not hidden under the bar). A sticky bar sits inside that padding, so each time focus returned
 * to it (closing the phone menu or a dialog) the browser scrolled the page up to "reveal" it.
 * A fixed bar never makes the page scroll. The spacer below keeps the content under the bar.
 */
export async function SiteHeader() {
  const t = await getT();

  return (
    <>
      {/* right-scroll-bar-position: while a dialog locks scrolling, keep the bar from shifting. */}
      <header className="right-scroll-bar-position fixed inset-x-0 top-0 z-40 h-[var(--site-header-height)] border-b border-line bg-paper/90 backdrop-blur supports-[backdrop-filter]:bg-paper/75">
        <Container className="flex h-full items-center gap-8">
          <Logo label={t("site.logo.home")} />

          <nav aria-label={t("site.nav.main")} className="hidden md:block">
            <ul className="flex items-center gap-6">
              {headerNav.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-sm font-medium text-ink-soft transition-colors hover:text-ink"
                  >
                    {t(item.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="ml-auto flex items-center gap-1">
            <div className="hidden items-center gap-1 md:flex">
              <LanguageToggle />
              <ThemeToggle />
              <span className="mx-2 h-5 w-px bg-line" aria-hidden="true" />
              <AccountActions />
            </div>
            <MobileNav />
          </div>
        </Container>
      </header>
      <div aria-hidden="true" className="h-[var(--site-header-height)]" />
    </>
  );
}
