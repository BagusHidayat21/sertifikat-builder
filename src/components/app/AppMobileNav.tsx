"use client";

import { Menu as MenuIcon, X } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import type { OrgRole } from "@/lib/auth/session-types";
import { AppNavLinks } from "./AppNavLinks";
import { OrgSwitcher, type OrgSwitcherItem, type PersonalSwitcherInfo } from "./OrgSwitcher";

interface AppMobileNavProps {
  slug: string;
  role: OrgRole;
  organizations: OrgSwitcherItem[];
  personal: PersonalSwitcherInfo;
  canCreate: boolean;
  /** Check certificate and help links, placed at the foot of the panel. */
  utilities: ReactNode;
}

/** Below `lg` the sidebar becomes a panel opened from the top bar. */
export function AppMobileNav({
  slug,
  role,
  organizations,
  personal,
  canCreate,
  utilities,
}: AppMobileNavProps) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        aria-label={t("site.nav.openMenu")}
        className={buttonStyles({ variant: "ghost", size: "icon", className: "-ml-1.5 lg:hidden" })}
      >
        <MenuIcon aria-hidden="true" />
      </SheetTrigger>
      <SheetContent
        side="left"
        showClose={false}
        className="flex w-[min(18rem,86vw)] flex-col gap-0 border-line bg-paper p-0 sm:max-w-none"
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-line pl-5 pr-3">
          <SheetTitle className="text-lg font-bold text-ink">{t("site.nav.menu")}</SheetTitle>
          <SheetClose
            aria-label={t("site.nav.closeMenu")}
            className={buttonStyles({ variant: "ghost", size: "icon" })}
          >
            <X aria-hidden="true" />
          </SheetClose>
        </div>
        <div className="shrink-0 px-3 pt-4">
          <OrgSwitcher
            organizations={organizations}
            currentSlug={slug}
            personal={personal}
            canCreate={canCreate}
            portal={false}
            onNavigate={() => setOpen(false)}
          />
        </div>
        <nav aria-label={t("app.nav.label")} className="min-h-0 flex-1 overflow-y-auto px-3 py-5">
          <AppNavLinks slug={slug} role={role} onNavigate={() => setOpen(false)} />
        </nav>
        <div className="shrink-0 border-t border-line px-3 py-3">{utilities}</div>
      </SheetContent>
    </Sheet>
  );
}
