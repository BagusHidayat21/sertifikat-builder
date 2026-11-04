"use client";
import {
  Columns2,
  Maximize,
  Minimize,
  RectangleHorizontal,
  ScanSearch,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";

export type ViewerSide = "front" | "back";
export type ViewerMode = "single" | "both";

interface ViewerToolbarProps {
  hasBack: boolean;
  canShowBoth: boolean;
  mode: ViewerMode;
  side: ViewerSide;
  onModeChange: (mode: ViewerMode) => void;
  onSideChange: (side: ViewerSide) => void;
  scale: number;
  isFit: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  onActualSize: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

export function ViewerToolbar({
  hasBack,
  canShowBoth,
  mode,
  side,
  onModeChange,
  onSideChange,
  scale,
  isFit,
  onZoomIn,
  onZoomOut,
  onFit,
  onActualSize,
  isFullscreen,
  onToggleFullscreen,
}: ViewerToolbarProps) {
  const { t } = useLanguage();
  const zoomLabel = `${Math.round(scale * 100)}%`;

  return (
    <div
      role="toolbar"
      aria-label={t("certificates.viewer.label")}
      className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-3 py-2"
    >
      <div className="flex items-center gap-2">
        {hasBack && mode === "single" && (
          <div role="group" className="flex gap-1">
            {(["front", "back"] as const).map((s) => (
              <Button
                key={s}
                size="sm"
                variant={side === s ? "default" : "outline"}
                aria-pressed={side === s}
                onClick={() => onSideChange(s)}
              >
                {t(s === "front" ? "certificates.frontSide" : "certificates.backSide")}
              </Button>
            ))}
          </div>
        )}
        {hasBack && canShowBoth && (
          <div role="group" className="flex gap-1">
            <Button
              size="icon-sm"
              variant={mode === "single" ? "default" : "outline"}
              aria-label={t("certificates.viewer.modeSingle")}
              title={t("certificates.viewer.modeSingle")}
              aria-pressed={mode === "single"}
              onClick={() => onModeChange("single")}
            >
              <RectangleHorizontal />
            </Button>
            <Button
              size="icon-sm"
              variant={mode === "both" ? "default" : "outline"}
              aria-label={t("certificates.viewer.modeBoth")}
              title={t("certificates.viewer.modeBoth")}
              aria-pressed={mode === "both"}
              onClick={() => onModeChange("both")}
            >
              <Columns2 />
            </Button>
          </div>
        )}
      </div>

      <div className="flex items-center gap-1">
        <Button
          size="icon-sm"
          variant="outline"
          aria-label={t("certificates.viewer.zoomOut")}
          title={t("certificates.viewer.zoomOut")}
          onClick={onZoomOut}
        >
          <ZoomOut />
        </Button>
        <span
          className="min-w-12 text-center text-sm tabular-nums text-muted-foreground"
          aria-live="polite"
        >
          {zoomLabel}
        </span>
        <Button
          size="icon-sm"
          variant="outline"
          aria-label={t("certificates.viewer.zoomIn")}
          title={t("certificates.viewer.zoomIn")}
          onClick={onZoomIn}
        >
          <ZoomIn />
        </Button>
        <Button
          size="icon-sm"
          variant={isFit ? "default" : "outline"}
          className={cn("ml-1")}
          aria-label={t("certificates.viewer.fit")}
          title={t("certificates.viewer.fit")}
          aria-pressed={isFit}
          onClick={onFit}
        >
          <ScanSearch />
        </Button>
        <Button
          size="sm"
          variant="outline"
          aria-label={t("certificates.viewer.actualSize")}
          title={t("certificates.viewer.actualSize")}
          onClick={onActualSize}
        >
          100%
        </Button>
        <Button
          size="icon-sm"
          variant="outline"
          aria-label={
            isFullscreen
              ? t("certificates.viewer.exitFullscreen")
              : t("certificates.viewer.fullscreen")
          }
          title={
            isFullscreen
              ? t("certificates.viewer.exitFullscreen")
              : t("certificates.viewer.fullscreen")
          }
          onClick={onToggleFullscreen}
        >
          {isFullscreen ? <Minimize /> : <Maximize />}
        </Button>
      </div>
    </div>
  );
}
