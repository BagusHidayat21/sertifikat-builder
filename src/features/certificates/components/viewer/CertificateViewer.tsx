"use client";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import { useImageSize, type ImageSizeState } from "./useImageSize";
import { useElementSize, useViewerZoom, type Size } from "./useViewerZoom";
import { ViewerStage } from "./ViewerStage";
import { ViewerToolbar, type ViewerMode, type ViewerSide } from "./ViewerToolbar";

/** Side by side needs room; narrower viewports show one side at a time. */
const BOTH_MIN_WIDTH = 640;
const GAP = 16; // matches `gap-4`
const PADDING = 16; // matches `p-4`
/** A4 landscape, used only to size placeholders until a real image size is known. */
const FALLBACK_SIZE: Size = { width: 1500, height: 1061 };

export interface CertificateViewerProps {
  frontSrc: string | null;
  backSrc?: string | null;
  /** The template has a back side; show a placeholder when this certificate lacks one. */
  backExpected?: boolean;
  /** Overlay drawn on top of each side (e.g. the "expired" stamp). */
  overlaySrc?: string | null;
  initialSide?: ViewerSide;
  className?: string;
}

const readySize = (state: ImageSizeState): Size | null =>
  state.status === "ready" ? { width: state.width, height: state.height } : null;

/**
 * The one component every certificate preview uses: front, back, or both at the real aspect
 * ratio, with zoom and fullscreen. It shows the stored images, which the renderer produced, so
 * it can never drift from what gets exported.
 */
export function CertificateViewer({
  frontSrc,
  backSrc = null,
  backExpected = false,
  overlaySrc = null,
  initialSide = "front",
  className,
}: CertificateViewerProps) {
  const { t } = useLanguage();
  const rootRef = useRef<HTMLDivElement>(null);
  const hasBack = !!backSrc || backExpected;

  const front = useImageSize(frontSrc);
  const back = useImageSize(backSrc);

  const [mode, setMode] = useState<ViewerMode>(hasBack ? "both" : "single");
  const [side, setSide] = useState<ViewerSide>(initialSide);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const { ref: viewportRef, size: viewport } = useElementSize();
  const canShowBoth = hasBack && viewport.width >= BOTH_MIN_WIDTH;
  const effectiveMode: ViewerMode = mode === "both" && canShowBoth ? "both" : "single";
  const activeSide: ViewerSide = hasBack ? side : "front";

  const frontSize = readySize(front.state);
  const backSize = readySize(back.state);
  const placeholder = frontSize ?? backSize ?? FALLBACK_SIZE;
  const sizeOf = (s: ViewerSide): Size => (s === "front" ? frontSize : backSize) ?? placeholder;

  const shownSides: ViewerSide[] = effectiveMode === "both" ? ["front", "back"] : [activeSide];
  const zoom = useViewerZoom(viewport, shownSides.map(sizeOf), GAP, PADDING);

  useEffect(() => {
    const onChange = () => setIsFullscreen(document.fullscreenElement === rootRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void rootRef.current?.requestFullscreen?.();
  }, []);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    switch (event.key) {
      case "ArrowLeft":
      case "ArrowRight":
        if (hasBack && effectiveMode === "single") {
          setSide((s) => (s === "front" ? "back" : "front"));
          event.preventDefault();
        }
        break;
      case "+":
      case "=":
        zoom.zoomIn();
        break;
      case "-":
        zoom.zoomOut();
        break;
      case "0":
        zoom.fit();
        break;
      case "f":
        toggleFullscreen();
        break;
    }
  };

  const stageFor = (s: ViewerSide) => {
    const isFront = s === "front";
    const src = isFront ? frontSrc : backSrc;
    const label = t(isFront ? "certificates.frontSide" : "certificates.backSide");
    return (
      <div key={s} className="flex flex-col items-center gap-2">
        <ViewerStage
          label={label}
          src={src}
          size={(isFront ? front : back).state}
          scale={zoom.scale}
          overlaySrc={overlaySrc}
          missingMessage={!isFront && !backSrc ? t("certificates.viewer.backMissing") : undefined}
          onRetry={(isFront ? front : back).retry}
          placeholder={sizeOf(s)}
        />
        {effectiveMode === "both" && (
          <span className="text-xs font-medium text-muted-foreground">{label}</span>
        )}
      </div>
    );
  };

  return (
    <div
      ref={rootRef}
      tabIndex={0}
      role="group"
      aria-label={t("certificates.viewer.label")}
      onKeyDown={onKeyDown}
      className={cn(
        "flex flex-col overflow-hidden rounded-lg border border-border bg-background outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isFullscreen ? "h-screen rounded-none" : "h-[68vh] min-h-[360px]",
        className,
      )}
    >
      <ViewerToolbar
        hasBack={hasBack}
        canShowBoth={canShowBoth}
        mode={effectiveMode}
        side={activeSide}
        onModeChange={setMode}
        onSideChange={setSide}
        scale={zoom.scale}
        isFit={zoom.isFit}
        onZoomIn={zoom.zoomIn}
        onZoomOut={zoom.zoomOut}
        onFit={zoom.fit}
        onActualSize={zoom.actualSize}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
      />
      <div ref={viewportRef} className="flex flex-1 overflow-auto bg-muted/30">
        <div className="m-auto flex items-start gap-4 p-4">{shownSides.map(stageFor)}</div>
      </div>
    </div>
  );
}
