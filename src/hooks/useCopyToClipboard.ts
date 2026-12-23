"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Copies text to the clipboard and tracks a short-lived `copiedKey` state with automatic
 * unmount cleanup so timers never fire on unmounted components.
 */
export function useCopyToClipboard(resetMs = 2000) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  async function copy(text: string, key = "default"): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopiedKey(null), resetMs);
      return true;
    } catch {
      return false;
    }
  }

  return { copiedKey, isCopied: (key = "default") => copiedKey === key, copy };
}
