import type { ReactNode } from "react";
import { LanguageToggle } from "@/components/site/LanguageToggle";
import { Logo } from "@/components/site/Logo";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { getT } from "@/contexts/language/server";
import type { Viewer } from "@/lib/auth/session-types";
import { cn } from "@/lib/utils";
import { UserMenu } from "./UserMenu";

/**
 * Frame of the pages outside an organization: /dashboard (choose or create one) and /akun.
 * Same top bar and `surface` work area as AppShell, with one centred column.
 */
interface AccountFrameProps {
  viewer: Viewer;
  /** Two-column pages (the account page) need more room than the organization list. */
  wide?: boolean;
  children: ReactNode;
}

export async function AccountFrame({ viewer, wide = false, children }: AccountFrameProps) {
  const t = await getT();
  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b border-line bg-paper/85 px-4 backdrop-blur-md sm:px-5 lg:px-6">
        <Logo label={t("app.logoLabel")} href="/dashboard" />
        <div className="ml-auto flex items-center gap-1">
          <LanguageToggle />
          <ThemeToggle />
          <span className="mx-1.5 h-6 w-px bg-line" aria-hidden="true" />
          <UserMenu
            name={viewer.name}
            email={viewer.email}
            avatarUrl={viewer.avatarUrl}
            accountHref="/account"
          />
        </div>
      </header>
      <main
        id="konten"
        className={cn(
          "mx-auto w-full min-w-0 flex-1 overflow-x-clip px-4 py-8 sm:px-6 lg:py-10",
          wide ? "max-w-6xl" : "max-w-3xl",
        )}
      >
        {children}
      </main>
    </div>
  );
}
