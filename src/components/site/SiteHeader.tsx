import { getT } from "@/contexts/language/server";
import { AccountActions } from "./AccountActions";
import { Container } from "./Container";
import { HeaderNavLinks } from "./HeaderNavLinks";
import { HeaderShell } from "./HeaderShell";
import { LanguageToggle } from "./LanguageToggle";
import { Logo } from "./Logo";
import { MobileNav } from "./MobileNav";
import { headerNav } from "./nav";
import { ThemeToggle } from "./ThemeToggle";

/**
 * Top bar of every (site) page. Menu items come from `headerNav` in ./nav.ts.
 *
 * Full-width editorial architectural header (inspired by modern SaaS & portfolio headers):
 * - Aligns cleanly with the 1360px container edges
 * - Smooth frosted-glass elevation + bottom scroll-progress hairline via HeaderShell
 * - Full-screen circular-reveal MobileNav on screens below `md`
 */
export async function SiteHeader() {
  const t = await getT();

  return (
    <HeaderShell>
      <Container className="relative flex h-full items-center justify-between gap-4">
        {/* Zone 1: Brand mark */}
        <div className="flex shrink-0 items-center">
          <Logo label={t("site.logo.home")} />
        </div>

        {/* Zone 2: Clean editorial navigation (centered on lg+) */}
        <nav
          aria-label={t("site.nav.main")}
          className="hidden md:block lg:absolute lg:left-1/2 lg:-translate-x-1/2"
        >
          <HeaderNavLinks labels={headerNav.map((item) => t(item.label))} />
        </nav>

        {/* Zone 3: Utilities + account CTAs (desktop) / quick theme toggle + full-screen Menu trigger (mobile) */}
        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden items-center gap-1.5 md:flex">
            <div className="flex items-center gap-0.5">
              <LanguageToggle />
              <ThemeToggle />
            </div>
            <span aria-hidden="true" className="mx-1.5 h-4 w-px bg-line" />
            <AccountActions />
          </div>

          <div className="flex items-center gap-1.5 md:hidden">
            <ThemeToggle />
            <MobileNav />
          </div>
        </div>
      </Container>
    </HeaderShell>
  );
}
