"use client";

import { type PointerEvent, useEffect, useRef, useState, useSyncExternalStore } from "react";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

const prefersReducedMotion = () => window.matchMedia(REDUCED_MOTION).matches;

/**
 * Steps through `count` rows, one every `intervalMs`, for the hero example.
 *
 * It stands still when the visitor:
 * - prefers reduced motion (until they press play),
 * - pressed pause (`toggle`),
 * - holds the mouse over the picture (to read it),
 * - cannot see it (scrolled away or another tab).
 *
 * Attach `ref` and `hoverProps` to the element that holds the picture.
 */
export function useRowCycle<T extends HTMLElement>(count: number, intervalMs: number) {
  const ref = useRef<T>(null);
  const [index, setIndex] = useState(0);
  // null = the visitor has not chosen; then reduced motion decides.
  const [choice, setChoice] = useState<boolean | null>(null);
  const [hovered, setHovered] = useState(false);
  const [onScreen, setOnScreen] = useState(true);

  // The server renders "playing"; the browser corrects it after hydration without a mismatch.
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    prefersReducedMotion,
    () => false,
  );
  const playing = choice ?? !reducedMotion;
  const running = playing && !hovered && onScreen;

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setIndex((current) => (current + 1) % count);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [running, count, intervalMs]);

  return {
    ref,
    index,
    playing,
    toggle: () => setChoice(!playing),
    // Mouse only: on touch screens a tap would pause it with no way to "leave".
    hoverProps: {
      onPointerEnter: (event: PointerEvent) => {
        if (event.pointerType === "mouse") setHovered(true);
      },
      onPointerLeave: () => setHovered(false),
    },
  };
}
