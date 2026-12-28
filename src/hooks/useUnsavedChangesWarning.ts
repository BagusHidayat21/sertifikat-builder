"use client";

import { useEffect } from "react";

/**
 * Prompts the browser's native leave-page confirmation dialog while `enabled` is true
 * (e.g. unsaved form/editor edits or an in-progress generation run).
 */
export function useUnsavedChangesWarning(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [enabled]);
}
