import type { ReactNode } from "react";
import Link from "next/link";
import { BookOpen, ScanSearch } from "lucide-react";
import { LanguageToggle } from "@/components/site/LanguageToggle";
import { Logo } from "@/components/site/Logo";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { getT } from "@/contexts/language/server";
import type { Organization, Viewer } from "@/lib/auth/session-types";
import { AppMobileNav } from "./AppMobileNav";
import { AppNavLinks } from "./AppNavLinks";
import { OrgSwitcher } from "./OrgSwitcher";
import { UserMenu } from "./UserMenu";

interface AppShellProps {
  viewer: Viewer;
  organization: Organization;
  organizations: Organization[];
  children: ReactNode;
}

/**
 * Frame of every page inside an organization (/org/[org]/...): sidebar with the organization
 * switcher and sections from `lg` up, a top bar with the phone menu, language, theme and account.
 * The skip link of the root layout jumps to <main id="konten">.
 */
export async function AppShell({ viewer, organization, organizations, children }: AppShellProps) {
  const t = await getT();
  const switcher = (
    <OrgSwitcher
      organizations={organizations.map(({ slug, name, role, logoUrl }) => ({
        slug,
        name,
        role,
        logoUrl,
      }))}
      currentSlug={organization.slug}
      canCreate={viewer.role === "owner"}
    />
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16.5rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface lg:flex">
        <div className="flex h-16 shrink-0 items-center px-5">
          <Logo label={t("app.logoLabel")} href="/dashboard" />
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-3 pb-4">
          {switcher}
          <nav aria-label={t("app.nav.label")}>
            <AppNavLinks slug={organization.slug} role={organization.role} />
          </nav>
          <ul className="mt-auto space-y-0.5 border-t border-line pt-4 text-sm">
            <li>
              <Link
                href="/search"
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-ink-soft transition-colors hover:bg-paper/70 hover:text-ink"
              >
                <ScanSearch className="size-[1.125rem]" aria-hidden="true" />
                {t("site.nav.verify")}
              </Link>
            </li>
            <li>
              <Link
                href="/faq"
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-ink-soft transition-colors hover:bg-paper/70 hover:text-ink"
              >
                <BookOpen className="size-[1.125rem]" aria-hidden="true" />
                {t("app.help")}
              </Link>
            </li>
          </ul>
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b border-line bg-paper/90 px-4 backdrop-blur sm:px-6">
          <AppMobileNav slug={organization.slug} role={organization.role} switcher={switcher} />
          <div className="lg:hidden">
            <Logo label={t("app.logoLabel")} href="/dashboard" />
          </div>
          <div className="ml-auto flex items-center gap-1">
            <LanguageToggle />
            <ThemeToggle />
            <span className="mx-1.5 h-6 w-px bg-line" aria-hidden="true" />
            <UserMenu name={viewer.name} email={viewer.email} />
          </div>
        </header>
        <main id="konten" className="w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}
