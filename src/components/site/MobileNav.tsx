"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, X } from "lucide-react";
import { type MouseEvent, useEffect, useRef, useState } from "react";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useLanguage } from "@/contexts/language";
import { AccountActions } from "./AccountActions";
import { buttonStyles } from "./button-styles";
import { LanguageToggle } from "./LanguageToggle";
import { headerNav, isNavItemActive } from "./nav";
import { ThemeToggle } from "./ThemeToggle";

/** Same breakpoint as Tailwind's `md`, where the full header menu takes over. */
const DESKTOP_QUERY = "(min-width: 768px)";

/** Delay between menu links sliding in, so they arrive one after another. */
const STAGGER_MS = 40;

/** A plain click (not ctrl/cmd/shift-click to open a new tab or window). */
const isPlainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/** Menu button and slide-in panel for small screens (hidden from `md` up). */
export function MobileNav() {
  const { t } = useLanguage();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // A link chosen in the menu is followed only after the panel has closed: while it is open the
  // page is locked, and a jump to an #anchor on this page would not scroll.
  const pendingHref = useRef<Route | null>(null);

  const followAfterClose = (event: MouseEvent, href: Route) => {
    if (!isPlainClick(event)) return;
    event.preventDefault();
    pendingHref.current = href;
    setOpen(false);
  };

  // Rotating a tablet to landscape shows the desktop menu: close the panel so it does not linger.
  useEffect(() => {
    const desktop = window.matchMedia(DESKTOP_QUERY);
    const closeOnDesktop = () => {
      if (desktop.matches) setOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        aria-label={t("site.nav.openMenu")}
        className={buttonStyles({ variant: "ghost", size: "icon", className: "md:hidden" })}
      >
        <Menu aria-hidden="true" />
      </SheetTrigger>

      <SheetContent
        side="right"
        showClose={false}
        onCloseAutoFocus={(event) => {
          const href = pendingHref.current;
          if (!href) return; // closed with X, Esc or a tap outside: focus goes back to the button
          event.preventDefault();
          pendingHref.current = null;
          router.push(href);
        }}
        className="w-[min(22rem,88vw)] gap-0 border-line bg-paper p-0 sm:max-w-none"
      >
        <div className="flex h-[var(--site-header-height)] shrink-0 items-center justify-between border-b border-line pl-6 pr-4">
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

        <nav aria-label={t("site.nav.main")} className="flex-1 overflow-y-auto px-3 py-4">
          <ul className="flex flex-col gap-1">
            {headerNav.map((item, index) => (
              <li
                key={item.href}
                className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-right-4 motion-safe:duration-300 motion-safe:fill-mode-both"
                style={{ animationDelay: `${80 + index * STAGGER_MS}ms` }}
              >
                <Link
                  href={item.href}
                  onClick={(event) => followAfterClose(event, item.href)}
                  aria-current={isNavItemActive(item, pathname) ? "page" : undefined}
                  className="flex min-h-12 items-center rounded-[10px] px-3 text-base font-medium text-ink transition-colors hover:bg-surface active:bg-surface aria-[current=page]:bg-brand/10 aria-[current=page]:font-semibold aria-[current=page]:text-brand-strong"
                >
                  {t(item.label)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="shrink-0 space-y-5 border-t border-line p-6">
          <AccountActions stacked onNavigate={() => setOpen(false)} />
          <div className="flex items-center justify-between">
            <span className="text-sm text-ink-soft">{t("site.nav.preferences")}</span>
            <div className="flex items-center gap-1">
              <LanguageToggle />
              <ThemeToggle />
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
