"use client";

import { useCallback, useEffect } from "react";
import { STANDARD_CANVAS_HEIGHT, STANDARD_CANVAS_WIDTH } from "@/lib/constants/canvas";
import type { PhotoLayerConfig, QRCodeLayerConfig } from "@/types/template-layout";
import type { Template } from "../../types";
import { centeredAnchorPercent, textLayerCenterOffsetXPercent } from "./align";
import type { TextLayer } from "./types";

interface UseConfigureCanvasScaleOptions {
  template: Template | null;
  templateImageUrl: string | null;
  textLayersCount: number;
  templateImageDimensions: { width: number; height: number } | null;
  isDesktop: boolean;
  canvasRef: React.RefObject<HTMLDivElement | null>;
  setCanvasScale: React.Dispatch<React.SetStateAction<number>>;
  textLayers: TextLayer[];
  photoLayers: PhotoLayerConfig[];
  qrLayers: QRCodeLayerConfig[];
  updateLayer: (layerId: string, updates: Partial<TextLayer>) => void;
  updatePhotoLayer: (layerId: string, updates: Partial<PhotoLayerConfig>) => void;
  updateQRLayer: (layerId: string, updates: Partial<QRCodeLayerConfig>) => void;
}

/**
 * Tracks responsive canvas scale via `ResizeObserver` + window resize and provides `centerLayer`.
 */
export function useConfigureCanvasScale({
  template,
  templateImageUrl,
  textLayersCount,
  templateImageDimensions,
  isDesktop,
  canvasRef,
  setCanvasScale,
  textLayers,
  photoLayers,
  qrLayers,
  updateLayer,
  updatePhotoLayer,
  updateQRLayer,
}: UseConfigureCanvasScaleOptions) {
  useEffect(() => {
    const updateScale = () => {
      if (!canvasRef.current) return;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (!canvasRef.current) return;
          const cw = canvasRef.current.offsetWidth;
          const ch = canvasRef.current.offsetHeight;
          if (cw <= 0 || (isDesktop && ch <= 0)) return;
          const tw = templateImageDimensions?.width || STANDARD_CANVAS_WIDTH;
          const th = templateImageDimensions?.height || STANDARD_CANVAS_HEIGHT;
          const sx = cw / tw;
          const sy = ch / th;
          const scale = isDesktop ? Math.min(sx, sy) : sx;
          if (isNaN(scale) || !isFinite(scale) || scale <= 0) return;
          setCanvasScale(scale);
        });
      });
    };
    const t1 = setTimeout(updateScale, 50);
    const t2 = setTimeout(updateScale, 100);
    const t3 = setTimeout(updateScale, 200);
    window.addEventListener("resize", updateScale);
    let ro: ResizeObserver | null = null;
    const el = canvasRef.current;
    if (el && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => requestAnimationFrame(updateScale));
      ro.observe(el);
    }
    updateScale();
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      window.removeEventListener("resize", updateScale);
      if (ro && el) ro.unobserve(el);
    };
  }, [
    template,
    templateImageUrl,
    textLayersCount,
    templateImageDimensions,
    isDesktop,
    canvasRef,
    setCanvasScale,
  ]);

  const centerLayer = useCallback(
    (kind: "text" | "photo" | "qr", id: string, axis: "x" | "y") => {
      const tw = templateImageDimensions?.width || STANDARD_CANVAS_WIDTH;
      const th = templateImageDimensions?.height || STANDARD_CANVAS_HEIGHT;

      if (kind === "text") {
        const layer = textLayers.find((l) => l.id === id);
        if (!layer) return;
        if (axis === "x") {
          const xPercent = centeredAnchorPercent(textLayerCenterOffsetXPercent(layer));
          updateLayer(id, { xPercent, x: Math.round(xPercent * tw) });
        } else {
          const yPercent = centeredAnchorPercent(0);
          updateLayer(id, { yPercent, y: Math.round(yPercent * th) });
        }
      } else if (kind === "photo") {
        const layer = photoLayers.find((l) => l.id === id);
        if (!layer) return;
        if (axis === "x") {
          const xPercent = centeredAnchorPercent((layer.widthPercent ?? 0) / 2);
          updatePhotoLayer(id, { xPercent, x: Math.round(xPercent * tw) });
        } else {
          const yPercent = centeredAnchorPercent((layer.heightPercent ?? 0) / 2);
          updatePhotoLayer(id, { yPercent, y: Math.round(yPercent * th) });
        }
      } else {
        const layer = qrLayers.find((l) => l.id === id);
        if (!layer) return;
        if (axis === "x") {
          const xPercent = centeredAnchorPercent((layer.widthPercent ?? 0) / 2);
          updateQRLayer(id, { xPercent, x: Math.round(xPercent * tw) });
        } else {
          const yPercent = centeredAnchorPercent((layer.heightPercent ?? 0) / 2);
          updateQRLayer(id, { yPercent, y: Math.round(yPercent * th) });
        }
      }
    },
    [
      templateImageDimensions,
      textLayers,
      photoLayers,
      qrLayers,
      updateLayer,
      updatePhotoLayer,
      updateQRLayer,
    ],
  );

  return { centerLayer };
}
