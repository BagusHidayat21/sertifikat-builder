"use client";

import { useEffect } from "react";
import { STANDARD_CANVAS_HEIGHT, STANDARD_CANVAS_WIDTH } from "@/lib/constants/canvas";
import type { PhotoLayerConfig, QRCodeLayerConfig } from "@/types/template-layout";
import type { TextLayer } from "./types";

function isEditableElement(active: Element | null): boolean {
  if (!active) return false;
  return (
    active.tagName === "INPUT" ||
    active.tagName === "TEXTAREA" ||
    (active as HTMLElement).isContentEditable ||
    (active as HTMLElement).contentEditable === "true"
  );
}

interface UseConfigureShortcutsOptions {
  configMode: "certificate" | "score";
  templateImageDimensions: { width: number; height: number } | null;
  textLayers: TextLayer[];
  photoLayers: PhotoLayerConfig[];
  qrLayers: QRCodeLayerConfig[];
  selectedLayerId: string | null;
  selectedPhotoLayerId: string | null;
  selectedQRLayerId: string | null;
  renamingLayerId: string | null;
  saving: boolean;
  setCertificateTextLayers: React.Dispatch<React.SetStateAction<TextLayer[]>>;
  setScoreTextLayers: React.Dispatch<React.SetStateAction<TextLayer[]>>;
  setCertificatePhotoLayers: React.Dispatch<React.SetStateAction<PhotoLayerConfig[]>>;
  setScorePhotoLayers: React.Dispatch<React.SetStateAction<PhotoLayerConfig[]>>;
  setCertificateQRLayers: React.Dispatch<React.SetStateAction<QRCodeLayerConfig[]>>;
  setScoreQRLayers: React.Dispatch<React.SetStateAction<QRCodeLayerConfig[]>>;
  deleteLayer: (layerId: string) => void;
  deletePhotoLayer: (layerId: string) => void;
  deleteQRLayer: (layerId: string) => void;
  duplicateLayer: (layerId: string) => void;
  handleSave: () => Promise<void>;
  handleUndo: () => void;
  handleRedo: () => void;
}

/**
 * Registers canvas keyboard interactions: Delete/Backspace, arrow nudging, and Ctrl/Cmd shortcuts
 * (save, undo, redo, duplicate).
 */
export function useConfigureShortcuts({
  configMode,
  templateImageDimensions,
  textLayers,
  photoLayers,
  qrLayers,
  selectedLayerId,
  selectedPhotoLayerId,
  selectedQRLayerId,
  renamingLayerId,
  saving,
  setCertificateTextLayers,
  setScoreTextLayers,
  setCertificatePhotoLayers,
  setScorePhotoLayers,
  setCertificateQRLayers,
  setScoreQRLayers,
  deleteLayer,
  deletePhotoLayer,
  deleteQRLayer,
  duplicateLayer,
  handleSave,
  handleUndo,
  handleRedo,
}: UseConfigureShortcutsOptions): void {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((!selectedLayerId && !selectedPhotoLayerId && !selectedQRLayerId) || renamingLayerId) {
        return;
      }
      if (isEditableElement(document.activeElement)) return;

      if ((e.key === "Delete" || e.key === "Backspace") && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (selectedLayerId) deleteLayer(selectedLayerId);
        else if (selectedPhotoLayerId) deletePhotoLayer(selectedPhotoLayerId);
        else if (selectedQRLayerId) deleteQRLayer(selectedQRLayerId);
        return;
      }

      const isArrow = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key);
      if (!isArrow) return;
      e.preventDefault();

      let step = 1;
      if (e.shiftKey) step = 10;
      if (e.altKey) step = 0.1;
      const tw = templateImageDimensions?.width || STANDARD_CANVAS_WIDTH;
      const th = templateImageDimensions?.height || STANDARD_CANVAS_HEIGHT;
      const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
      const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;

      if (selectedLayerId) {
        const layer = textLayers.find((l) => l.id === selectedLayerId);
        if (!layer) return;
        const nx = Math.max(0, Math.min(tw, layer.x + dx));
        const ny = Math.max(0, Math.min(th, layer.y + dy));
        const setter = configMode === "certificate" ? setCertificateTextLayers : setScoreTextLayers;
        setter((prev) =>
          prev.map((l) =>
            l.id === selectedLayerId
              ? {
                  ...l,
                  x: Math.round(nx * 10) / 10,
                  y: Math.round(ny * 10) / 10,
                  xPercent: nx / tw,
                  yPercent: ny / th,
                }
              : l,
          ),
        );
      }
      if (selectedPhotoLayerId) {
        const photo = photoLayers.find((l) => l.id === selectedPhotoLayerId);
        if (!photo) return;
        const cx = photo.xPercent * tw;
        const cy = photo.yPercent * th;
        const nx = Math.max(0, Math.min(tw, cx + dx));
        const ny = Math.max(0, Math.min(th, cy + dy));
        const setter =
          configMode === "certificate" ? setCertificatePhotoLayers : setScorePhotoLayers;
        setter((prev) =>
          prev.map((l) =>
            l.id === selectedPhotoLayerId
              ? {
                  ...l,
                  x: Math.round(nx * 10) / 10,
                  y: Math.round(ny * 10) / 10,
                  xPercent: nx / tw,
                  yPercent: ny / th,
                }
              : l,
          ),
        );
      }
      if (selectedQRLayerId) {
        const qr = qrLayers.find((l) => l.id === selectedQRLayerId);
        if (!qr) return;
        const cx = qr.xPercent * tw;
        const cy = qr.yPercent * th;
        const nx = Math.max(0, Math.min(tw, cx + dx));
        const ny = Math.max(0, Math.min(th, cy + dy));
        const setter = configMode === "certificate" ? setCertificateQRLayers : setScoreQRLayers;
        setter((prev) =>
          prev.map((l) =>
            l.id === selectedQRLayerId
              ? {
                  ...l,
                  x: Math.round(nx * 10) / 10,
                  y: Math.round(ny * 10) / 10,
                  xPercent: nx / tw,
                  yPercent: ny / th,
                }
              : l,
          ),
        );
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    selectedLayerId,
    selectedPhotoLayerId,
    selectedQRLayerId,
    renamingLayerId,
    textLayers,
    photoLayers,
    qrLayers,
    configMode,
    templateImageDimensions,
    setCertificateTextLayers,
    setScoreTextLayers,
    setCertificatePhotoLayers,
    setScorePhotoLayers,
    setCertificateQRLayers,
    setScoreQRLayers,
    deleteLayer,
    deletePhotoLayer,
    deleteQRLayer,
  ]);

  useEffect(() => {
    const handleShortcuts = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key.toLowerCase();

      if (!e.shiftKey && key === "s") {
        e.preventDefault();
        if (!saving) void handleSave();
        return;
      }

      // Let native undo/redo work inside text inputs and textareas.
      if (isEditableElement(document.activeElement)) return;

      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((key === "z" && e.shiftKey) || (key === "y" && !e.shiftKey)) {
        e.preventDefault();
        handleRedo();
      } else if (key === "d" && !e.shiftKey && selectedLayerId && !renamingLayerId) {
        e.preventDefault();
        duplicateLayer(selectedLayerId);
      }
    };
    window.addEventListener("keydown", handleShortcuts);
    return () => window.removeEventListener("keydown", handleShortcuts);
  }, [
    handleSave,
    handleUndo,
    handleRedo,
    saving,
    selectedLayerId,
    renamingLayerId,
    duplicateLayer,
  ]);
}
