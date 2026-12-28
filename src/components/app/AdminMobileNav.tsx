"use client";

import { Menu as MenuIcon, X } from "lucide-react";
import { type ReactNode, useState } from "react";
import { buttonStyles } from "@/components/site/button-styles";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useLanguage } from "@/contexts/language";
import type { PlatformRole } from "@/lib/auth/permissions";
import { AdminNavLinks } from "./AdminNavLinks";

interface AdminMobileNavProps {
  platformRole: PlatformRole;
  utilities: ReactNode;
}

/** Mobile drawer for the Platform Superadmin Console (`/admin/**`). */
export function AdminMobileNav({ platformRole, utilities }: AdminMobileNavProps) {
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
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-line pl-5 pr-3">
          <SheetTitle className="text-lg font-bold text-ink">{t("admin.title")}</SheetTitle>
          <SheetClose
            aria-label={t("site.nav.closeMenu")}
            className={buttonStyles({ variant: "ghost", size: "icon" })}
          >
            <X aria-hidden="true" />
          </SheetClose>
        </div>
        <nav aria-label={t("admin.nav.console")} className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
          <AdminNavLinks platformRole={platformRole} onNavigate={() => setOpen(false)} />
        </nav>
        <div className="shrink-0 border-t border-line px-3 py-3">{utilities}</div>
      </SheetContent>
    </Sheet>
  );
}
