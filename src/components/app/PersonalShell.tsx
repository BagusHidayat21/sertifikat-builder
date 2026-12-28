import type { Route } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { LifeBuoy, ScanSearch, Shield } from "lucide-react";
import { LanguageToggle } from "@/components/site/LanguageToggle";
import { Logo } from "@/components/site/Logo";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { getT } from "@/contexts/language/server";
import { getMyOrganizations } from "@/lib/auth/session";
import type { Organization, Viewer } from "@/lib/auth/session-types";
import { OrgSwitcher } from "./OrgSwitcher";
import { PersonalMobileNav } from "./PersonalMobileNav";
import { PersonalNavLinks } from "./PersonalNavLinks";
import { UserMenu } from "./UserMenu";

interface PersonalShellProps {
  viewer: Viewer;
  /** Pre-fetched organizations (optional; fetched via cached `getMyOrganizations()` if omitted). */
  organizations?: Organization[];
  /** Current page label shown in the top bar next to the personal workspace badge. */
  title?: string;
  children: ReactNode;
}

const utilityLink =
  "flex h-9 items-center gap-3 rounded-lg px-3 text-sm font-medium text-ink-soft transition-colors hover:bg-surface hover:text-ink";

/**
 * Sidebar shell for personal pages (/dashboard?semua=1, /my-certificates, /account).
 * Mirrors AppShell and shows the unified Personal <-> Organization switcher whenever the user
 * belongs to at least one organization or may create one.
 */
export async function PersonalShell({
  viewer,
  organizations: givenOrganizations,
  title,
  children,
}: PersonalShellProps) {
  const [t, organizations] = await Promise.all([
    getT(),
    givenOrganizations ? Promise.resolve(givenOrganizations) : getMyOrganizations(),
  ]);
  const orgItems = organizations.map(({ slug, name, role, logoUrl }) => ({
    slug,
    name,
    role,
    logoUrl,
  }));
  const canCreate = viewer.role === "owner" || viewer.emailConfirmed;
  const showSwitcher = orgItems.length > 0;
  const personal = {
    name: viewer.name,
    email: viewer.email,
    avatarUrl: viewer.avatarUrl,
  };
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
          <Logo label={t("app.logoLabel")} href="/dashboard?semua=1" />
        </div>
        {showSwitcher && (
          <div className="shrink-0 px-3 pt-3">
            <OrgSwitcher
              organizations={orgItems}
              currentSlug={null}
              personal={personal}
              canCreate={canCreate}
            />
          </div>
        )}
        <nav aria-label={t("app.nav.label")} className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
          <PersonalNavLinks canCreate={canCreate} />
        </nav>
        <div className="shrink-0 space-y-2 border-t border-line px-3 py-3">
          {utilities}
          <UserMenu
            variant="card"
            name={viewer.name}
            email={viewer.email}
            avatarUrl={viewer.avatarUrl}
            accountHref="/account"
          />
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b border-line bg-paper/85 px-3 backdrop-blur-md sm:gap-3 sm:px-4 lg:px-5">
          <PersonalMobileNav
            organizations={orgItems}
            personal={personal}
            canCreate={canCreate}
            utilities={utilities}
          />
          <div className="lg:hidden">
            <Logo label={t("app.logoLabel")} href="/dashboard?semua=1" />
          </div>
          <p className="hidden truncate text-sm font-medium text-ink-soft lg:block">
            <span className="text-ink-soft">{t("app.personal.badge")}</span>
            {title && (
              <>
                <span className="mx-2 text-line">/</span>
                <span className="font-semibold text-ink">{title}</span>
              </>
            )}
          </p>
          <div className="ml-auto flex items-center gap-1">
            <LanguageToggle />
            <ThemeToggle />
            <span className="mx-1.5 h-6 w-px bg-line lg:hidden" aria-hidden="true" />
            <UserMenu
              name={viewer.name}
              email={viewer.email}
              avatarUrl={viewer.avatarUrl}
              accountHref="/account"
              className="lg:hidden"
            />
          </div>
        </header>
        <main
          id="konten"
          className="w-full min-w-0 flex-1 overflow-x-clip px-3 py-4 sm:px-4 lg:px-6 lg:py-5"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
