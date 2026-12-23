import React, { useEffect, useRef, useState } from "react";
import { TextLayer } from "./types";
import { PhotoLayerConfig, QRCodeLayerConfig } from "@/types/template-layout";
import { STANDARD_CANVAS_WIDTH, STANDARD_CANVAS_HEIGHT } from "@/lib/constants/canvas";
import { snapToCanvasCenter, textLayerCenterOffsetXPercent } from "./align";

export interface DragContext {
  configMode: "certificate" | "score";
  canvasRef: React.RefObject<HTMLDivElement | null>;
  canvasScale: number;
  templateImageDimensions: { width: number; height: number } | null;
  textLayers: TextLayer[];
  photoLayers: PhotoLayerConfig[];
  qrLayers: QRCodeLayerConfig[];
  setCertificateTextLayers: React.Dispatch<React.SetStateAction<TextLayer[]>>;
  setScoreTextLayers: React.Dispatch<React.SetStateAction<TextLayer[]>>;
  setCertificatePhotoLayers: React.Dispatch<React.SetStateAction<PhotoLayerConfig[]>>;
  setScorePhotoLayers: React.Dispatch<React.SetStateAction<PhotoLayerConfig[]>>;
  setCertificateQRLayers: React.Dispatch<React.SetStateAction<QRCodeLayerConfig[]>>;
  setScoreQRLayers: React.Dispatch<React.SetStateAction<QRCodeLayerConfig[]>>;
  setSelectedLayerId: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedPhotoLayerId: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedQRLayerId: React.Dispatch<React.SetStateAction<string | null>>;
  updateQRLayer: (layerId: string, updates: Partial<QRCodeLayerConfig>) => void;
}

type PositionedLayer = {
  id: string;
  x?: number;
  y?: number;
  xPercent?: number | null;
  yPercent?: number | null;
};

type ResizeDirection = "right" | "left" | "top" | "bottom" | "corner";

/**
 * Unified Pointer-Events drag & resize hook for text, photo, and QR layers.
 * Supports touch/pen devices everywhere, listens for `pointercancel`, and cleans up active
 * document listeners on unmount so no listeners ever leak when navigating away mid-drag.
 */
export function useConfigureDrag(ctx: DragContext) {
  const {
    configMode,
    canvasRef,
    canvasScale,
    templateImageDimensions,
    textLayers,
    photoLayers,
    qrLayers,
    setCertificateTextLayers,
    setScoreTextLayers,
    setCertificatePhotoLayers,
    setScorePhotoLayers,
    setCertificateQRLayers,
    setScoreQRLayers,
    setSelectedLayerId,
    setSelectedPhotoLayerId,
    setSelectedQRLayerId,
    updateQRLayer,
  } = ctx;

  const [snapGuides, setSnapGuides] = useState<{ x: boolean; y: boolean }>({ x: false, y: false });
  const snapGuidesRef = useRef(snapGuides);
  const activeCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      activeCleanupRef.current?.();
      activeCleanupRef.current = null;
    };
  }, []);

  const updateSnapGuides = (x: boolean, y: boolean) => {
    if (snapGuidesRef.current.x === x && snapGuidesRef.current.y === y) return;
    const next = { x, y };
    snapGuidesRef.current = next;
    setSnapGuides(next);
  };

  const attachPointerSession = (
    target: HTMLElement | null,
    pointerId: number,
    onMove: (e: PointerEvent) => void,
    onEnd?: () => void,
  ) => {
    activeCleanupRef.current?.();
    if (target?.setPointerCapture) {
      try {
        target.setPointerCapture(pointerId);
      } catch (err) {
        console.warn("[editor] setPointerCapture skipped:", err);
      }
    }
    const cleanup = () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointercancel", onUp);
      if (target?.releasePointerCapture) {
        try {
          if (target.hasPointerCapture?.(pointerId)) target.releasePointerCapture(pointerId);
        } catch (err) {
          console.warn("[editor] releasePointerCapture skipped:", err);
        }
      }
      if (activeCleanupRef.current === cleanup) activeCleanupRef.current = null;
    };
    const onUp = () => {
      onEnd?.();
      cleanup();
    };
    activeCleanupRef.current = cleanup;
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onUp);
  };

  const startMoveDrag = <T extends PositionedLayer>(
    layer: T | undefined,
    e: React.PointerEvent | React.MouseEvent,
    options: {
      centerOffsetXPercent: number;
      centerOffsetYPercent?: number;
      onUpdate: (xPercent: number, yPercent: number, x: number, y: number) => void;
      onEnd?: () => void;
    },
  ) => {
    if (!layer || !canvasRef.current) return;
    const tw = templateImageDimensions?.width || STANDARD_CANVAS_WIDTH;
    const th = templateImageDimensions?.height || STANDARD_CANVAS_HEIGHT;
    const scale = canvasScale || 1;
    const startX = e.clientX;
    const startY = e.clientY;
    const startLX =
      (layer.xPercent !== undefined && layer.xPercent !== null
        ? layer.xPercent
        : (layer.x ?? 0) / STANDARD_CANVAS_WIDTH) * tw;
    const startLY =
      (layer.yPercent !== undefined && layer.yPercent !== null
        ? layer.yPercent
        : (layer.y ?? 0) / STANDARD_CANVAS_HEIGHT) * th;

    const pointerId = "pointerId" in e ? e.pointerId : 1;
    const target = "pointerId" in e ? (e.target as HTMLElement) : null;

    attachPointerSession(
      target,
      pointerId,
      (me) => {
        const rawX = Math.max(0, Math.min(tw, startLX + (me.clientX - startX) / scale));
        const rawY = Math.max(0, Math.min(th, startLY + (me.clientY - startY) / scale));
        const snapped = snapToCanvasCenter(rawX / tw, rawY / th, {
          centerOffsetXPercent: options.centerOffsetXPercent,
          centerOffsetYPercent: options.centerOffsetYPercent,
          disabled: me.altKey,
        });
        updateSnapGuides(snapped.snappedX, snapped.snappedY);
        options.onUpdate(
          snapped.xPercent,
          snapped.yPercent,
          Math.round(snapped.xPercent * STANDARD_CANVAS_WIDTH),
          Math.round(snapped.yPercent * STANDARD_CANVAS_HEIGHT),
        );
      },
      () => {
        updateSnapGuides(false, false);
        options.onEnd?.();
      },
    );
  };

  const handleLayerPointerDown = (layerId: string, e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setSelectedLayerId(layerId);
    const layer = textLayers.find((l) => l.id === layerId);
    if (!layer) return;
    const setter = configMode === "certificate" ? setCertificateTextLayers : setScoreTextLayers;
    startMoveDrag(layer, e, {
      centerOffsetXPercent: textLayerCenterOffsetXPercent(layer),
      onUpdate: (xPercent, yPercent, x, y) => {
        setter((prev) =>
          prev.map((l) =>
            l.id === layerId ? { ...l, xPercent, yPercent, x, y, isDragging: true } : l,
          ),
        );
      },
      onEnd: () => setter((prev) => prev.map((l) => ({ ...l, isDragging: false }))),
    });
  };

  const handlePhotoLayerMouseDown = (layerId: string, e: React.PointerEvent | React.MouseEvent) => {
    e.stopPropagation();
    setSelectedPhotoLayerId(layerId);
    const layer = photoLayers.find((l) => l.id === layerId);
    if (!layer) return;
    const setter = configMode === "certificate" ? setCertificatePhotoLayers : setScorePhotoLayers;
    startMoveDrag(layer, e, {
      centerOffsetXPercent: (layer.widthPercent ?? 0) / 2,
      centerOffsetYPercent: (layer.heightPercent ?? 0) / 2,
      onUpdate: (xPercent, yPercent, x, y) => {
        setter((prev) =>
          prev.map((l) => (l.id === layerId ? { ...l, xPercent, yPercent, x, y } : l)),
        );
      },
    });
  };

  const handleQRLayerMouseDown = (layerId: string, e: React.PointerEvent | React.MouseEvent) => {
    e.stopPropagation();
    setSelectedQRLayerId(layerId);
    const layer = qrLayers.find((l) => l.id === layerId);
    if (!layer) return;
    const setter = configMode === "certificate" ? setCertificateQRLayers : setScoreQRLayers;
    startMoveDrag(layer, e, {
      centerOffsetXPercent: (layer.widthPercent ?? 0) / 2,
      centerOffsetYPercent: (layer.heightPercent ?? 0) / 2,
      onUpdate: (xPercent, yPercent, x, y) => {
        setter((prev) =>
          prev.map((l) => (l.id === layerId ? { ...l, xPercent, yPercent, x, y } : l)),
        );
      },
    });
  };

  const handleResizePointerDown = (
    layerId: string,
    e: React.PointerEvent,
    direction: ResizeDirection = "right",
  ) => {
    e.stopPropagation();
    e.preventDefault();
    const layer = textLayers.find((l) => l.id === layerId);
    if (!layer || !canvasRef.current) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const startWidth = layer.maxWidth || 300;
    const startHeight = layer.fontSize * (layer.lineHeight || 1.2);
    const setter = configMode === "certificate" ? setCertificateTextLayers : setScoreTextLayers;

    attachPointerSession(e.target as HTMLElement, e.pointerId, (me) => {
      const scale = canvasScale || 1;
      const dx = (me.clientX - startX) / scale;
      const dy = (me.clientY - startY) / scale;
      const updates: Partial<TextLayer> = {};

      if (direction === "right" || direction === "left") {
        updates.maxWidth = Math.round(
          Math.max(50, startWidth + (direction === "right" ? dx : -dx)),
        );
      } else if (direction === "bottom" || direction === "top") {
        updates.lineHeight =
          Math.round(
            Math.max(
              0.5,
              Math.min(3, (startHeight + (direction === "bottom" ? dy : -dy)) / layer.fontSize),
            ) * 10,
          ) / 10;
      } else {
        updates.maxWidth = Math.round(Math.max(50, startWidth + dx));
        updates.lineHeight =
          Math.round(Math.max(0.5, Math.min(3, (startHeight + dy) / layer.fontSize)) * 10) / 10;
      }
      setter((prev) => prev.map((l) => (l.id === layerId ? { ...l, ...updates } : l)));
    });
  };

  const handleQRResizePointerDown = (
    layerId: string,
    e: React.PointerEvent,
    direction: ResizeDirection = "corner",
  ) => {
    e.stopPropagation();
    e.preventDefault();
    const layer = qrLayers.find((l) => l.id === layerId);
    if (!layer || !canvasRef.current) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const startSize = layer.width;

    attachPointerSession(e.target as HTMLElement, e.pointerId, (me) => {
      const tw = templateImageDimensions?.width || STANDARD_CANVAS_WIDTH;
      const th = templateImageDimensions?.height || STANDARD_CANVAS_HEIGHT;
      const scale = canvasScale || 1;
      const dx = (me.clientX - startX) / scale;
      const dy = (me.clientY - startY) / scale;
      const delta =
        direction === "right"
          ? dx
          : direction === "left"
            ? -dx
            : direction === "bottom"
              ? dy
              : direction === "top"
                ? -dy
                : Math.abs(dx) > Math.abs(dy)
                  ? dx
                  : dy;
      const newSize = Math.max(50, Math.min(Math.min(tw, th) * 0.8, startSize + delta));
      updateQRLayer(layerId, {
        width: Math.round(newSize),
        height: Math.round(newSize),
        widthPercent: newSize / tw,
        heightPercent: newSize / th,
      });
    });
  };

  return {
    snapGuides,
    handleLayerPointerDown,
    handleResizePointerDown,
    handleQRResizePointerDown,
    handlePhotoLayerMouseDown,
    handleQRLayerMouseDown,
  };
}
