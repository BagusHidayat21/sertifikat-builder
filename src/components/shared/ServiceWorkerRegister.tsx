"use client";

import { useEffect } from "react";

/**
 * Registers /sw.js so the app can be installed and shows /offline.html without a connection.
 * Production only: in development, actively unregister any previously installed service worker
 * and clear its static caches (e.g. left over from running `pnpm start` on localhost) so dev
 * chunks such as translation dictionaries are never served stale.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    if (process.env.NODE_ENV !== "production") {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => Promise.all(registrations.map((reg) => reg.unregister())))
        .catch(() => {});
      if ("caches" in window) {
        caches
          .keys()
          .then((keys) =>
            Promise.all(keys.filter((k) => k.startsWith("certify-")).map((k) => caches.delete(k))),
          )
          .catch(() => {});
      }
      return;
    }

    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch((err) => console.error("Service worker registration failed:", err));
  }, []);

  return null;
}
