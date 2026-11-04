"use client";
import { useCallback, useEffect, useState } from "react";

export interface Size {
  width: number;
  height: number;
}

const MIN_SCALE = 0.05;
const MAX_SCALE = 4;
const MAX_FIT_SCALE = 1.5;
const STEP = 1.25;

/** Tracks the pixel size of an element. Use the returned ref callback on the element. */
export function useElementSize() {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });

  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  return { ref: setElement, size };
}

const clamp = (value: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, value));

/**
 * Zoom for a stage of `shown` images (natural pixel sizes) laid out in a row.
 * "fit" scales them to the viewport; a number is a fixed factor of the natural size.
 */
export function useViewerZoom(viewport: Size, shown: Size[], gap: number, padding: number) {
  const [zoom, setZoom] = useState<"fit" | number>("fit");

  const totalWidth =
    shown.reduce((sum, s) => sum + s.width, 0) + gap * Math.max(0, shown.length - 1);
  const maxHeight = shown.reduce((max, s) => Math.max(max, s.height), 0);
  const fitScale =
    viewport.width > 0 && viewport.height > 0 && totalWidth > 0 && maxHeight > 0
      ? Math.min(
          MAX_FIT_SCALE,
          clamp(
            Math.min(
              (viewport.width - 2 * padding) / totalWidth,
              (viewport.height - 2 * padding) / maxHeight,
            ),
          ),
        )
      : 1;
  const scale = zoom === "fit" ? fitScale : zoom;

  const zoomIn = useCallback(() => setZoom(clamp(scale * STEP)), [scale]);
  const zoomOut = useCallback(() => setZoom(clamp(scale / STEP)), [scale]);
  const fit = useCallback(() => setZoom("fit"), []);
  const actualSize = useCallback(() => setZoom(1), []);

  return { scale, isFit: zoom === "fit", zoomIn, zoomOut, fit, actualSize };
}
