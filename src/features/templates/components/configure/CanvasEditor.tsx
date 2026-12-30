"use client";

import { useEffect, useRef, useState } from "react";
import type { TextLayerConfig, PhotoLayerConfig, QRCodeLayerConfig } from "@/types/template-layout";
import type { Template } from "@/features/templates";
import { CanvasBackground } from "./canvas/CanvasBackground";
import { CanvasPhotoLayerItem } from "./canvas/CanvasPhotoLayerItem";
import { CanvasQRLayerItem } from "./canvas/CanvasQRLayerItem";
import { CanvasTextLayerItem, type ResizeDirection } from "./canvas/CanvasTextLayerItem";

interface CanvasEditorProps {
  template: Template;
  templateImageUrl: string | null;
  templateImageDimensions: { width: number; height: number } | null;
  textLayers: TextLayerConfig[];
  photoLayers: PhotoLayerConfig[];
  qrLayers: QRCodeLayerConfig[];
  selectedLayerId: string | null;
  selectedPhotoLayerId: string | null;
  selectedQRLayerId: string | null;
  canvasRef: React.RefObject<HTMLDivElement | null>;
  canvasScale: number;
  isDesktop: boolean;
  isTablet: boolean;
  configMode: "certificate" | "score";
  imagesLoaded: { certificate: boolean; score: boolean };
  previewTexts: Record<string, string>;
  setSelectedLayerId: (id: string | null) => void;
  setSelectedPhotoLayerId: (id: string | null) => void;
  setSelectedQRLayerId: (id: string | null) => void;
  handleLayerPointerDown: (id: string, e: React.PointerEvent) => void;
  handleResizePointerDown: (id: string, e: React.PointerEvent, direction: ResizeDirection) => void;
  handleQRResizePointerDown: (
    id: string,
    e: React.PointerEvent,
    direction: ResizeDirection,
  ) => void;
  handlePhotoLayerMouseDown: (id: string, e: React.PointerEvent | React.MouseEvent) => void;
  handleQRLayerMouseDown: (id: string, e: React.PointerEvent | React.MouseEvent) => void;
  snapGuides?: { x: boolean; y: boolean };
}

export function CanvasEditor({
  template,
  templateImageUrl,
  templateImageDimensions,
  textLayers,
  photoLayers,
  qrLayers,
  selectedLayerId,
  selectedPhotoLayerId,
  selectedQRLayerId,
  canvasRef,
  canvasScale,
  isDesktop,
  isTablet,
  configMode,
  imagesLoaded,
  previewTexts,
  setSelectedLayerId,
  setSelectedPhotoLayerId,
  setSelectedQRLayerId,
  handleLayerPointerDown,
  handleResizePointerDown,
  handleQRResizePointerDown,
  handlePhotoLayerMouseDown,
  handleQRLayerMouseDown,
  snapGuides,
}: CanvasEditorProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState<{ width: number; height: number } | null>(null);

  useEffect(() => {
    if (!isDesktop) return;
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const width = el.clientWidth;
      const height = el.clientHeight;
      if (width > 0 && height > 0) {
        setStageSize((prev) =>
          prev && prev.width === width && prev.height === height ? prev : { width, height },
        );
      }
    };
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isDesktop]);

  const desktopFit =
    isDesktop && templateImageDimensions && stageSize
      ? (() => {
          const scale = Math.min(
            stageSize.width / templateImageDimensions.width,
            stageSize.height / templateImageDimensions.height,
          );
          if (!Number.isFinite(scale) || scale <= 0) return null;
          return {
            width: Math.floor(templateImageDimensions.width * scale),
            height: Math.floor(templateImageDimensions.height * scale),
          };
        })()
      : null;

  const clearSelection = () => {
    setSelectedLayerId(null);
    setSelectedPhotoLayerId(null);
    setSelectedQRLayerId(null);
  };

  const selectTextLayer = (id: string) => {
    setSelectedLayerId(id);
    setSelectedPhotoLayerId(null);
    setSelectedQRLayerId(null);
  };

  const selectPhotoLayer = (id: string) => {
    setSelectedPhotoLayerId(id);
    setSelectedLayerId(null);
    setSelectedQRLayerId(null);
  };

  const selectQRLayer = (id: string) => {
    setSelectedQRLayerId(id);
    setSelectedLayerId(null);
    setSelectedPhotoLayerId(null);
  };

  return (
    <div
      className="order-1 relative lg:order-1 lg:flex lg:h-full lg:min-h-0 lg:flex-1 lg:flex-col"
      style={{
        maxHeight: isDesktop
          ? "none"
          : templateImageDimensions &&
              templateImageDimensions.height > templateImageDimensions.width
            ? "55dvh"
            : "38dvh",
        height: isDesktop ? "100%" : "auto",
      }}
    >
      <div
        className="flex w-full flex-col overflow-visible rounded-2xl border border-line bg-paper p-2 shadow-sm sm:p-3 md:p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:p-6"
        style={{ height: "100%", flexShrink: 0 }}
      >
        <div
          ref={stageRef}
          className="relative flex w-full min-h-0 flex-1 items-center justify-center"
        >
          {!templateImageDimensions && (
            <div className="flex h-full w-full items-center justify-center animate-pulse">
              <div
                className="flex h-full max-h-full max-w-full items-center justify-center rounded-lg bg-surface"
                style={{ aspectRatio: "3/4" }}
              >
                <div className="text-sm text-ink-soft">Loading preview...</div>
              </div>
            </div>
          )}

          {templateImageDimensions && (
            <div
              ref={canvasRef}
              className="relative mx-auto shrink-0 overflow-visible transition-opacity duration-300 ease-in-out"
              style={{
                aspectRatio: `${templateImageDimensions.width}/${templateImageDimensions.height}`,
                width: desktopFit
                  ? `${desktopFit.width}px`
                  : isDesktop && templateImageDimensions.height > templateImageDimensions.width
                    ? "auto"
                    : "100%",
                height: desktopFit
                  ? `${desktopFit.height}px`
                  : isDesktop && templateImageDimensions.height > templateImageDimensions.width
                    ? "100%"
                    : "auto",
                maxWidth: "100%",
                maxHeight: "100%",
                transform:
                  !isDesktop && templateImageDimensions.height > templateImageDimensions.width
                    ? "scale(0.92)"
                    : "none",
                transformOrigin: "top center",
              }}
            >
              <div
                className="absolute top-0 left-0 border-2 border-gray-300 dark:border-gray-700 rounded-lg bg-gradient-to-br from-gray-50 to-white dark:from-gray-900 dark:to-gray-950 overflow-hidden"
                style={{
                  width: isDesktop ? `${templateImageDimensions.width}px` : "100%",
                  height: isDesktop ? `${templateImageDimensions.height}px` : "100%",
                  transform: isDesktop ? `scale(${canvasScale})` : "none",
                  transformOrigin: "top left",
                  cursor: "default",
                  userSelect: "none",
                  WebkitUserSelect: "none",
                  MozUserSelect: "none",
                  msUserSelect: "none",
                }}
                onClick={clearSelection}
              >
                {templateImageUrl && (
                  <CanvasBackground
                    template={template}
                    templateImageUrl={templateImageUrl}
                    configMode={configMode}
                    imagesLoaded={imagesLoaded}
                  />
                )}

                {snapGuides?.x && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 z-50 border-l-2 border-dashed border-blue-500/80"
                  />
                )}
                {snapGuides?.y && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute left-0 right-0 top-1/2 -translate-y-1/2 z-50 border-t-2 border-dashed border-blue-500/80"
                  />
                )}

                {textLayers
                  .filter((layer) => layer.visible !== false)
                  .map((layer) => (
                    <CanvasTextLayerItem
                      key={layer.id}
                      layer={layer}
                      isSelected={selectedLayerId === layer.id}
                      templateWidth={templateImageDimensions.width}
                      canvasScale={canvasScale}
                      isDesktop={isDesktop}
                      isTablet={isTablet}
                      configMode={configMode}
                      previewTexts={previewTexts}
                      onSelect={selectTextLayer}
                      onPointerDown={handleLayerPointerDown}
                      onResizePointerDown={handleResizePointerDown}
                    />
                  ))}

                {[...photoLayers]
                  .filter((layer) => layer.visible !== false)
                  .sort((a, b) => a.zIndex - b.zIndex)
                  .map((layer) => (
                    <CanvasPhotoLayerItem
                      key={layer.id}
                      layer={layer}
                      isSelected={selectedPhotoLayerId === layer.id}
                      onSelect={selectPhotoLayer}
                      onPointerDown={handlePhotoLayerMouseDown}
                    />
                  ))}

                {[...qrLayers]
                  .sort((a, b) => a.zIndex - b.zIndex)
                  .map((layer) => (
                    <CanvasQRLayerItem
                      key={layer.id}
                      layer={layer}
                      isSelected={selectedQRLayerId === layer.id}
                      onSelect={selectQRLayer}
                      onPointerDown={handleQRLayerMouseDown}
                      onResizePointerDown={handleQRResizePointerDown}
                    />
                  ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
