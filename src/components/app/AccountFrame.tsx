import type { ReactNode } from "react";
import { LanguageToggle } from "@/components/site/LanguageToggle";
import { Logo } from "@/components/site/Logo";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { getT } from "@/contexts/language/server";
import type { Viewer } from "@/lib/auth/session-types";
import { UserMenu } from "./UserMenu";

/** Frame of the pages outside an organization: /dashboard (choose or create one) and /akun. */
export async function AccountFrame({ viewer, children }: { viewer: Viewer; children: ReactNode }) {
  const t = await getT();
  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <header className="flex h-16 shrink-0 items-center gap-2 border-b border-line bg-paper px-4 sm:px-6">
        <Logo label={t("app.logoLabel")} href="/dashboard" />
        <div className="ml-auto flex items-center gap-1">
          <LanguageToggle />
          <ThemeToggle />
          <span className="mx-1.5 h-6 w-px bg-line" aria-hidden="true" />
          <UserMenu name={viewer.name} email={viewer.email} />
        </div>
      </header>
      <main id="konten" className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 lg:py-16">
        {children}
      </main>
    </div>
  );
}
