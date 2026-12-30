"use client";

import { useEffect, useRef, type ReactNode } from "react";

const SCROLLED_AT = 10;

/**
 * Full-width sticky architectural header shell:
 * - Clean and airy at scroll top, smoothly elevates to frosted glass on scroll
 * - 60fps rAF scroll-progress hairline along the bottom border (zero React state re-renders)
 */
export function HeaderShell({ children }: { children: ReactNode }) {
  const headerRef = useRef<HTMLElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const y = window.scrollY;
      header.dataset.scrolled = y > SCROLLED_AT ? "true" : "false";

      if (progressRef.current && !reduced.matches) {
        const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const progress = Math.max(0, Math.min(1, y / max));
        progressRef.current.style.transform = `scaleX(${progress})`;
      }
    };

    const onScroll = () => {
      rafId ||= window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <header
      ref={headerRef}
      data-scrolled="false"
      className="right-scroll-bar-position sticky top-0 z-40 h-[var(--site-header-height)] w-full border-b border-transparent bg-paper/75 backdrop-blur-md transition-[background-color,border-color,box-shadow] duration-300 ease-out data-[scrolled=true]:border-line/85 data-[scrolled=true]:bg-paper/90 data-[scrolled=true]:shadow-[0_10px_32px_-22px_rgb(11_18_32/0.22)] data-[scrolled=true]:backdrop-blur-xl"
    >
      {children}
      {/* Razor-thin scroll-progress hairline */}
      <span
        ref={progressRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] origin-left scale-x-0 bg-gradient-to-r from-brand-strong via-brand to-verified transition-transform duration-150 ease-out motion-reduce:hidden"
      />
    </header>
  );
}
