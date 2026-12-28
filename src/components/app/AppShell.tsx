import type { Route } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { LifeBuoy, ScanSearch, Shield } from "lucide-react";
import { LanguageToggle } from "@/components/site/LanguageToggle";
import { Logo } from "@/components/site/Logo";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { getT } from "@/contexts/language/server";
import type { Organization, Viewer } from "@/lib/auth/session-types";
import { AppBreadcrumb } from "./AppBreadcrumb";
import { AppMobileNav } from "./AppMobileNav";
import { AppNavLinks } from "./AppNavLinks";
import { NotificationBell } from "./NotificationBell";
import { orgHref } from "./nav";
import { OrgSwitcher } from "./OrgSwitcher";
import { UserMenu } from "./UserMenu";

interface AppShellProps {
  viewer: Viewer;
  organization: Organization;
  organizations: Organization[];
  children: ReactNode;
}

const utilityLink =
  "flex h-9 items-center gap-3 rounded-lg px-3 text-sm font-medium text-ink-soft transition-colors hover:bg-surface hover:text-ink";

/**
 * Frame of every page inside an organization (/org/[org]/...).
 * From `lg` up: a white sidebar (switcher, sections, help, account) next to a top bar with the
 * breadcrumb, over a `surface` work area where panels sit as white sheets. Below `lg` the sidebar
 * becomes AppMobileNav. The skip link of the root layout jumps to <main id="konten">.
 */
export async function AppShell({ viewer, organization, organizations, children }: AppShellProps) {
  const t = await getT();
  const orgItems = organizations.map(({ slug, name, role, logoUrl }) => ({
    slug,
    name,
    role,
    logoUrl,
  }));
  const canCreate = viewer.role === "owner" || viewer.emailConfirmed;
  const personal = {
    name: viewer.name,
    email: viewer.email,
    avatarUrl: viewer.avatarUrl,
  };
  const switcher = (
    <OrgSwitcher
      organizations={orgItems}
      currentSlug={organization.slug}
      personal={personal}
      canCreate={canCreate}
    />
  );
  const utilities = (
    <ul className="space-y-0.5">
      {viewer.platformRole && (
        <li>
          <Link href={"/admin" as Route} className={utilityLink}>
            <Shield className="size-[1.125rem] text-brand-strong" aria-hidden="true" />
            {t("admin.title")}
          </Link>
        </li>
      )}
      <li>
        <Link href="/search" className={utilityLink}>
          <ScanSearch className="size-[1.125rem] text-ink-soft/80" aria-hidden="true" />
          {t("site.nav.verify")}
        </Link>
      </li>
      <li>
        <Link href="/faq" className={utilityLink}>
          <LifeBuoy className="size-[1.125rem] text-ink-soft/80" aria-hidden="true" />
          {t("app.help")}
        </Link>
      </li>
    </ul>
  );

  return (
    <div className="min-h-dvh bg-surface lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-paper lg:flex">
        <div className="flex h-14 shrink-0 items-center justify-center border-b border-line px-4">
          <Logo label={t("app.logoLabel")} href="/dashboard" />
        </div>
        <div className="shrink-0 px-3 pt-3">{switcher}</div>
        <nav aria-label={t("app.nav.label")} className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
          <AppNavLinks slug={organization.slug} role={organization.role} />
        </nav>
        <div className="shrink-0 space-y-2 border-t border-line px-3 py-3">
          {utilities}
          <UserMenu
            variant="card"
            name={viewer.name}
            email={viewer.email}
            avatarUrl={viewer.avatarUrl}
            accountHref={orgHref(organization.slug, "account")}
          />
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b border-line bg-paper/85 px-3 backdrop-blur-md sm:gap-3 sm:px-4 lg:px-5">
          <AppMobileNav
            slug={organization.slug}
            role={organization.role}
            organizations={orgItems}
            personal={personal}
            canCreate={canCreate}
            utilities={utilities}
          />
          <div className="lg:hidden">
            <Logo label={t("app.logoLabel")} href="/dashboard" />
          </div>
          <AppBreadcrumb slug={organization.slug} orgName={organization.name} />
          <div className="ml-auto flex items-center gap-1">
            <NotificationBell />
            <LanguageToggle />
            <ThemeToggle />
            <span className="mx-1.5 h-6 w-px bg-line lg:hidden" aria-hidden="true" />
            <UserMenu
              name={viewer.name}
              email={viewer.email}
              avatarUrl={viewer.avatarUrl}
              accountHref={orgHref(organization.slug, "account")}
              className="lg:hidden"
            />
          </div>
        </header>
        <main
          id="konten"
          className="w-full min-w-0 flex-1 overflow-x-clip px-3 py-4 sm:px-4 lg:px-5 lg:py-4"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
