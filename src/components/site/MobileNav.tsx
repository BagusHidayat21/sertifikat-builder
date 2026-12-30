"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import {
  type CSSProperties,
  type MouseEvent,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "@/contexts/language";
import { AccountActions } from "./AccountActions";
import { Container } from "./Container";
import { LanguageToggle } from "./LanguageToggle";
import { Logo } from "./Logo";
import { headerNav, isNavItemActive } from "./nav";
import { ThemeToggle } from "./ThemeToggle";

const DESKTOP_QUERY = "(min-width: 768px)";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const OPEN_DURATION_MS = 500;
const CLOSE_DURATION_MS = 360;

const emptySubscribe = () => () => {};
const getIsClient = () => true;
const getIsServer = () => false;

type MenuState = "idle" | "open" | "closing";

const isPlainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/** Tactile 3-bar hamburger that morphs smoothly into an X (pure CSS geometry in site.css). */
function MorphMenuIcon({ open }: { open: boolean }) {
  return (
    <span aria-hidden="true" className="morph-burger" data-open={open ? "true" : "false"}>
      <span className="morph-burger-line" data-bar="1" />
      <span className="morph-burger-line" data-bar="2" />
      <span className="morph-burger-line" data-bar="3" />
    </span>
  );
}

/**
 * Full-screen mobile navigation:
 * - Portaled directly to `document.body` so `<header>` backdrop-filter never clips/traps it
 * - Native `<dialog>` sized to 100dvw × 100dvh in `site.css`
 * - Circular reveal animation from the exact hamburger button coordinates (Web Animations API)
 */
export function MobileNav() {
  const { t, language } = useLanguage();
  const router = useRouter();
  const pathname = usePathname();

  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const morphRafRef = useRef<number>(0);
  const clipAnimRef = useRef<Animation | null>(null);
  const originRef = useRef<{ ox: number; oy: number; r: number }>({ ox: 340, oy: 34, r: 1200 });

  const mounted = useSyncExternalStore(emptySubscribe, getIsClient, getIsServer);
  const [menuState, setMenuState] = useState<MenuState>("idle");
  const [morphOpen, setMorphOpen] = useState(false);
  const menuStateRef = useRef<MenuState>("idle");

  const setState = (next: MenuState) => {
    menuStateRef.current = next;
    setMenuState(next);
  };

  const clearTimers = () => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (morphRafRef.current !== 0) {
      cancelAnimationFrame(morphRafRef.current);
      morphRafRef.current = 0;
    }
    if (clipAnimRef.current) {
      clipAnimRef.current.cancel();
      clipAnimRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearTimers();
      document.documentElement.style.overflow = "";
    };
  }, []);

  // Close automatically if viewport expands to desktop width (e.g. tablet rotation)
  useEffect(() => {
    const desktop = window.matchMedia(DESKTOP_QUERY);
    const onChange = () => {
      if (desktop.matches && menuStateRef.current !== "idle") {
        clearTimers();
        const el = dialogRef.current;
        if (el?.open) el.close();
        if (el) el.style.clipPath = "";
        document.documentElement.style.overflow = "";
        setMorphOpen(false);
        setState("idle");
      }
    };
    desktop.addEventListener("change", onChange);
    return () => desktop.removeEventListener("change", onChange);
  }, []);

  const openMenu = () => {
    clearTimers();
    const el = dialogRef.current;
    if (!el) return;

    const rect = triggerRef.current?.getBoundingClientRect();
    const ox = rect ? Math.round(rect.left + rect.width / 2) : Math.max(0, window.innerWidth - 32);
    const oy = rect ? Math.round(rect.top + rect.height / 2) : 34;
    const r = Math.ceil(
      Math.hypot(Math.max(ox, window.innerWidth - ox), Math.max(oy, window.innerHeight - oy)) + 32,
    );
    originRef.current = { ox, oy, r };

    document.documentElement.style.overflow = "hidden";

    if (window.matchMedia(REDUCED_MOTION_QUERY).matches) {
      el.style.clipPath = "";
      if (!el.open) el.showModal();
      setState("open");
      setMorphOpen(true);
      return;
    }

    el.style.clipPath = `circle(0px at ${ox}px ${oy}px)`;
    setMorphOpen(false);
    if (!el.open) el.showModal();
    setState("open");

    clipAnimRef.current = el.animate(
      [
        { clipPath: `circle(0px at ${ox}px ${oy}px)` },
        { clipPath: `circle(${r}px at ${ox}px ${oy}px)` },
      ],
      {
        duration: OPEN_DURATION_MS,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        fill: "forwards",
      },
    );
    clipAnimRef.current.onfinish = () => {
      el.style.clipPath = "";
      clipAnimRef.current = null;
    };

    morphRafRef.current = requestAnimationFrame(() => {
      morphRafRef.current = requestAnimationFrame(() => {
        setMorphOpen(true);
        morphRafRef.current = 0;
      });
    });
  };

  const closeMenu = ({
    restoreFocus = false,
    afterClose,
  }: { restoreFocus?: boolean; afterClose?: () => void } = {}) => {
    const el = dialogRef.current;
    if (!el || !el.open || menuStateRef.current === "closing") return;

    const finish = () => {
      clearTimers();
      if (el.open) el.close();
      el.style.clipPath = "";
      document.documentElement.style.overflow = "";
      setMorphOpen(false);
      setState("idle");
      if (restoreFocus) triggerRef.current?.focus();
      afterClose?.();
    };

    if (window.matchMedia(REDUCED_MOTION_QUERY).matches) {
      finish();
      return;
    }

    clearTimers();
    const { ox, oy, r } = originRef.current;
    setMorphOpen(false);
    setState("closing");

    clipAnimRef.current = el.animate(
      [
        { clipPath: `circle(${r}px at ${ox}px ${oy}px)` },
        { clipPath: `circle(0px at ${ox}px ${oy}px)` },
      ],
      {
        duration: CLOSE_DURATION_MS,
        easing: "cubic-bezier(0.65, 0, 0.35, 1)",
        fill: "forwards",
      },
    );
    closeTimerRef.current = setTimeout(finish, CLOSE_DURATION_MS);
  };

  const handleLinkClick = (event: MouseEvent<HTMLAnchorElement>, href: Route) => {
    if (!isPlainClick(event)) {
      closeMenu({ restoreFocus: false });
      return;
    }
    event.preventDefault();
    closeMenu({
      restoreFocus: false,
      afterClose: () => {
        if (href.startsWith("/#") && pathname === "/") {
          const id = href.slice(2);
          const target = document.getElementById(id);
          if (target) {
            window.history.pushState(null, "", href);
            target.scrollIntoView({ behavior: "smooth" });
            return;
          }
        }
        router.push(href);
      },
    });
  };

  const dialogNode = (
    <dialog
      ref={dialogRef}
      data-mobile-nav-dialog=""
      data-state={menuState}
      aria-label={t("site.nav.menu")}
      onCancel={(event) => {
        event.preventDefault();
        closeMenu({ restoreFocus: true });
      }}
    >
      <div className="relative flex min-h-dvh w-full flex-col justify-between overflow-hidden bg-paper text-ink">
        {/* Subtle studio aura & architectural dot matrix */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full blur-3xl"
          style={{
            background:
              "radial-gradient(circle, rgb(var(--c-brand) / 0.12) 0%, rgb(var(--c-verified) / 0.05) 55%, transparent 75%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage: "radial-gradient(rgb(var(--c-line) / 0.9) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />

        {/* Top Bar (exact SiteHeader height & Container padding for rock-steady alignment) */}
        <div
          data-menu-top-bar=""
          className="relative z-10 h-[var(--site-header-height)] shrink-0 border-b border-line/80 bg-paper/90 backdrop-blur-md"
        >
          <Container className="flex h-full items-center justify-between gap-4">
            <div onClick={() => closeMenu({ restoreFocus: false })}>
              <Logo label={t("site.logo.home")} />
            </div>
            <button
              type="button"
              aria-label={t("site.nav.closeMenu")}
              onClick={() => closeMenu({ restoreFocus: true })}
              className="inline-flex size-10 items-center justify-center rounded-lg text-ink transition-colors duration-200 hover:bg-surface hover:text-brand active:scale-95"
            >
              <MorphMenuIcon open={morphOpen} />
            </button>
          </Container>
        </div>

        {/* Main Full-Screen Editorial Navigation */}
        <div className="relative z-10 flex flex-1 flex-col justify-center py-8">
          <Container>
            <div
              data-menu-item=""
              style={{ "--menu-i": 0 } as CSSProperties}
              aria-hidden="true"
              className="mb-5 flex items-center justify-between gap-4"
            >
              <span className="inline-flex items-center gap-2.5 font-mono text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-brand">
                <span className="h-px w-5 bg-brand" />
                <span>{language === "id" ? "Navigasi" : "Navigation"}</span>
              </span>
              <span className="font-mono text-[0.6875rem] font-medium tabular-nums text-ink-soft">
                01–{String(headerNav.length).padStart(2, "0")}
              </span>
            </div>

            <nav aria-label={t("site.nav.main")}>
              <ul className="divide-y divide-line/80 border-y border-line/80">
                {headerNav.map((item, index) => {
                  const active = isNavItemActive(item, pathname);
                  const indexLabel = String(index + 1).padStart(2, "0");
                  const isAnchor = item.href.includes("#");

                  return (
                    <li
                      key={item.href}
                      data-menu-item=""
                      style={{ "--menu-i": index + 1 } as CSSProperties}
                    >
                      <Link
                        href={item.href}
                        onClick={(event) => handleLinkClick(event, item.href)}
                        aria-current={active ? "page" : undefined}
                        className="group flex min-h-[4.25rem] w-full items-center justify-between gap-4 py-3.5 text-ink transition-colors duration-200 hover:text-brand aria-[current=page]:text-brand"
                      >
                        <span className="flex items-baseline gap-4">
                          <span
                            aria-hidden="true"
                            className="font-mono text-xs font-medium tabular-nums text-ink-soft/80 transition-colors duration-200 group-hover:text-brand group-aria-[current=page]:text-brand"
                          >
                            {indexLabel}
                          </span>
                          <span className="text-[1.625rem] font-bold tracking-[-0.03em] sm:text-3xl">
                            {t(item.label)}
                          </span>
                          {active && (
                            <span
                              aria-hidden="true"
                              className="mb-1 inline-block size-2 rounded-full bg-brand"
                            />
                          )}
                        </span>

                        <span
                          aria-hidden="true"
                          className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line/80 bg-surface/70 text-ink-soft transition-all duration-200 group-hover:border-brand/40 group-hover:bg-brand/10 group-hover:text-brand group-aria-[current=page]:border-brand/40 group-aria-[current=page]:bg-brand/10 group-aria-[current=page]:text-brand"
                        >
                          {isAnchor ? (
                            <ArrowUpRight className="size-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                          ) : (
                            <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                          )}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </Container>
        </div>

        {/* Bottom Action & Preferences Dock */}
        <div
          data-menu-bar=""
          className="relative z-10 shrink-0 border-t border-line/80 bg-surface/70 py-5 backdrop-blur-md"
        >
          <Container className="space-y-4">
            <AccountActions stacked onNavigate={() => closeMenu({ restoreFocus: false })} />

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="inline-flex items-center gap-2 font-mono text-[0.6875rem] font-medium text-ink-soft">
                <span className="size-1.5 rounded-full bg-verified" aria-hidden="true" />
                Certivo
              </span>

              <div className="flex items-center gap-1 rounded-full border border-line/80 bg-paper px-2 py-1">
                <LanguageToggle />
                <ThemeToggle />
              </div>
            </div>
          </Container>
        </div>
      </div>
    </dialog>
  );

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={menuState === "open"}
        aria-label={t("site.nav.openMenu")}
        onClick={openMenu}
        className="inline-flex size-10 items-center justify-center rounded-lg text-ink transition-colors duration-200 hover:bg-surface hover:text-brand active:scale-95 md:hidden"
      >
        <MorphMenuIcon open={morphOpen} />
      </button>

      {mounted ? createPortal(dialogNode, document.body) : null}
    </>
  );
}
