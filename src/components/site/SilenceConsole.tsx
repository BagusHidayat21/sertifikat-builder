"use client";

import { useEffect } from "react";

/**
 * Silences browser console output (log/info/debug/warn/error) in production & staging builds
 * so internal errors, API details, and debug traces are never exposed in DevTools.
 * Server-side logs (PM2 / API routes) are unaffected.
 */
export function SilenceConsole() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    const noop = () => {};
    console.log = noop;
    console.info = noop;
    console.debug = noop;
    console.warn = noop;
    console.error = noop;
  }, []);

  return null;
}
