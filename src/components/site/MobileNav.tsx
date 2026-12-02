"use client";

import Link from "next/link";
import { Menu } from "lucide-react";
import { useState } from "react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useLanguage } from "@/contexts/language";
import { AccountActions } from "./AccountActions";
import { buttonStyles } from "./button-styles";
import { LanguageToggle } from "./LanguageToggle";
import { headerNav } from "./nav";
import { ThemeToggle } from "./ThemeToggle";

/** Menu button and slide-in panel for small screens (hidden from `md` up). */
export function MobileNav() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        aria-label={t("site.nav.openMenu")}
        className={buttonStyles({ variant: "ghost", size: "icon", className: "md:hidden" })}
      >
        <Menu aria-hidden="true" />
      </SheetTrigger>
      <SheetContent side="right" className="w-[min(20rem,85vw)] border-line bg-paper p-6">
        <SheetTitle className="font-display text-lg text-ink">{t("site.nav.menu")}</SheetTitle>
        <nav aria-label={t("site.nav.main")} className="mt-6">
          <ul className="flex flex-col">
            {headerNav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-md py-3 text-base font-medium text-ink hover:text-brand-strong"
                >
                  {t(item.label)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-6 border-t border-line pt-6">
          <AccountActions stacked />
        </div>
        <div className="mt-4 flex items-center gap-1">
          <LanguageToggle />
          <ThemeToggle />
        </div>
      </SheetContent>
    </Sheet>
  );
}
