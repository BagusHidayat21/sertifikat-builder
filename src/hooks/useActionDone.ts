"use client";

import { useEffect, useRef } from "react";

/**
 * Runs `onDone` once for each new successful result of a Server Action used with useActionState
 * (`{ ok: true }`), e.g. to show a toast and close the dialog.
 */
export function useActionDone<S extends { ok?: boolean }>(state: S, onDone: (state: S) => void) {
  const handled = useRef<S | null>(null);
  const callback = useRef(onDone);
  useEffect(() => {
    callback.current = onDone;
  });
  useEffect(() => {
    if (!state.ok || handled.current === state) return;
    handled.current = state;
    callback.current(state);
  }, [state]);
}
