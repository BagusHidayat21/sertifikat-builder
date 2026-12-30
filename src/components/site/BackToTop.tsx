"use client";

import { ArrowUp } from "lucide-react";

interface BackToTopProps {
  label: string;
}

/** Tactile scroll-to-top pill button for the footer colophon. */
export function BackToTop({ label }: BackToTopProps) {
  const scrollToTop = () => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <button
      type="button"
      onClick={scrollToTop}
      className="group inline-flex h-8 items-center gap-1.5 rounded-full border border-line/90 bg-paper px-3 text-xs font-semibold text-ink-soft transition-colors duration-200 hover:border-brand/50 hover:text-brand"
    >
      <span>{label}</span>
      <ArrowUp
        aria-hidden="true"
        className="size-3.5 transition-transform duration-200 group-hover:-translate-y-0.5"
      />
    </button>
  );
}
