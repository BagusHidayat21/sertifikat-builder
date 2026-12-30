import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, Shield } from "lucide-react";
import { LanguageToggle } from "@/components/site/LanguageToggle";
import { Logo } from "@/components/site/Logo";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { getT } from "@/contexts/language/server";
import type { PlatformRole } from "@/lib/auth/permissions";
import type { Viewer } from "@/lib/auth/session-types";
import { AdminMobileNav } from "./AdminMobileNav";
import { AdminNavLinks } from "./AdminNavLinks";
import { UserMenu } from "./UserMenu";

interface AdminShellProps {
  viewer: Viewer & { platformRole: PlatformRole };
  children: ReactNode;
}

const utilityLink =
  "flex h-9 items-center gap-3 rounded-lg px-3 text-sm font-medium text-ink-soft transition-colors hover:bg-surface hover:text-ink";

/** Sidebar shell for the Platform Superadmin Console (`/admin/**`). */
export async function AdminShell({ viewer, children }: AdminShellProps) {
  const t = await getT();
  const utilities = (
    <ul className="space-y-0.5">
      <li>
        <Link href={"/dashboard?semua=1" as Route} className={utilityLink}>
          <ArrowLeft className="size-[1.125rem] text-ink-soft/80" aria-hidden="true" />
          {t("admin.nav.backToApp")}
        </Link>
      </li>
    </ul>
  );

  return (
    <div className="min-h-dvh w-full max-w-full overflow-x-clip bg-surface lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-paper lg:flex">
        <div className="flex h-12 shrink-0 items-center justify-center border-b border-line px-4">
          <Logo label={t("app.logoLabel")} href={"/admin" as Route} />
        </div>
        <div className="shrink-0 px-3 pt-3">
          <div className="flex items-center gap-2 rounded-xl border border-brand/25 bg-brand/5 px-3 py-2 text-xs">
            <Shield className="size-4 shrink-0 text-brand-strong" aria-hidden="true" />
            <div className="min-w-0">
              <p className="truncate font-semibold text-ink">{t("admin.title")}</p>
              <p className="truncate font-mono text-[0.6875rem] text-ink-soft">
                {viewer.platformRole}
              </p>
            </div>
          </div>
        </div>
        <nav aria-label={t("admin.nav.console")} className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
          <AdminNavLinks platformRole={viewer.platformRole} />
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

      <div className="flex min-h-dvh w-full min-w-0 max-w-full flex-col">
        <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center gap-2 border-b border-line bg-paper/90 px-3 backdrop-blur-md sm:gap-3 sm:px-4 lg:px-5">
          <AdminMobileNav platformRole={viewer.platformRole} utilities={utilities} />
          <div className="lg:hidden">
            <Logo label={t("app.logoLabel")} href={"/admin" as Route} />
          </div>
          <p className="hidden items-center gap-2 truncate text-sm font-medium text-ink-soft lg:flex">
            <Shield className="size-4 text-brand-strong" aria-hidden="true" />
            <span className="font-semibold text-ink">{t("admin.title")}</span>
            <span className="rounded-md bg-brand/10 px-2 py-0.5 font-mono text-xs font-semibold text-brand-strong">
              {viewer.platformRole}
            </span>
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
          className="w-full min-w-0 flex-1 overflow-x-clip px-3 py-4 sm:px-4 lg:px-5 lg:py-4"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
