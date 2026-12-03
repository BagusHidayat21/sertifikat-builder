"use client";

import { useLayoutEffect } from "react";
import { THEME_STORAGE_KEY } from "./theme";

/**
 * Puts the saved theme back on <html> after React has rendered it on the client.
 *
 * ThemeInitScript runs before the first paint, but a page that calls notFound() first arrives as
 * an error shell (<html id="__next_error__">) that React then replaces with a new <html>, without
 * the `dark` class. This runs before the browser paints that new element. On normal pages the class
 * is already there and nothing changes.
 */
export function ThemeRestore() {
  useLayoutEffect(() => {
    try {
      if (window.localStorage.getItem(THEME_STORAGE_KEY) === "dark") {
        document.documentElement.classList.add("dark");
      }
    } catch {}
  }, []);
  return null;
}
