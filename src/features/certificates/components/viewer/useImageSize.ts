"use client";
import { useCallback, useEffect, useState } from "react";

export type ImageSizeState =
  | { status: "empty" }
  | { status: "loading" }
  | { status: "ready"; width: number; height: number }
  | { status: "error" };

/**
 * Preloads an image to learn its natural size, so a viewer can lay it out at the real aspect
 * ratio instead of a hard-coded one. `retry` reloads after an error.
 */
export function useImageSize(src: string | null | undefined) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; value: ImageSizeState } | null>(null);
  const key = src ? `${src}#${attempt}` : "";

  useEffect(() => {
    if (!src) return;
    let cancelled = false;
    const img = new window.Image();
    img.onload = () => {
      if (cancelled) return;
      setResult({
        key,
        value: { status: "ready", width: img.naturalWidth, height: img.naturalHeight },
      });
    };
    img.onerror = () => {
      if (!cancelled) setResult({ key, value: { status: "error" } });
    };
    img.src = src;
    return () => {
      cancelled = true;
      img.onload = null;
      img.onerror = null;
    };
  }, [src, key]);

  const state: ImageSizeState = !src
    ? { status: "empty" }
    : result?.key === key
      ? result.value
      : { status: "loading" };
  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  return { state, retry };
}
