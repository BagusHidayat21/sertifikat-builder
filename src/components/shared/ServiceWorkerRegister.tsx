"use client";

import { useEffect } from "react";

/**
 * Registers /sw.js so the app can be installed and shows /offline.html without a connection.
 * Production only: a service worker in development makes hot reload and debugging confusing.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;

    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch((err) => console.error("Service worker registration failed:", err));
  }, []);

  return null;
}
