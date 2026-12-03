"use client";

import { Menu as MenuIcon, X } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import type { OrgRole } from "@/lib/auth/session-types";
import { AppNavLinks } from "./AppNavLinks";

interface AppMobileNavProps {
  slug: string;
  role: OrgRole;
  /** The organization switcher, rendered by the server and placed at the top of the panel. */
  switcher: ReactNode;
}

/** Below `lg` the sidebar becomes a panel opened from the top bar. */
export function AppMobileNav({ slug, role, switcher }: AppMobileNavProps) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        aria-label={t("site.nav.openMenu")}
        className={buttonStyles({ variant: "ghost", size: "icon", className: "lg:hidden" })}
      >
        <MenuIcon aria-hidden="true" />
      </SheetTrigger>
      <SheetContent
        side="left"
        showClose={false}
        className="w-[min(20rem,86vw)] gap-0 border-line bg-surface p-0 sm:max-w-none"
      >
        <div className="flex h-16 items-center justify-between border-b border-line pl-5 pr-3">
          <SheetTitle className="font-display text-lg font-bold text-ink">
            {t("site.nav.menu")}
          </SheetTitle>
          <SheetClose
            aria-label={t("site.nav.closeMenu")}
            className={buttonStyles({ variant: "ghost", size: "icon" })}
          >
            <X aria-hidden="true" />
          </SheetClose>
        </div>
        <div className="space-y-5 overflow-y-auto p-4">
          {switcher}
          <nav aria-label={t("app.nav.label")}>
            <AppNavLinks slug={slug} role={role} onNavigate={() => setOpen(false)} />
          </nav>
        </div>
      </SheetContent>
    </Sheet>
  );
}
