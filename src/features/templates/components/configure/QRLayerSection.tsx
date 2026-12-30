"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Hash, QrCode, Trash2 } from "lucide-react";
import { STANDARD_CANVAS_WIDTH, STANDARD_CANVAS_HEIGHT } from "@/lib/constants/canvas";
import type { QRCodeLayerConfig } from "@/types/template-layout";
import { PositionControls } from "./shared/PositionControls";

interface QRLayerSectionProps {
  qrLayers: QRCodeLayerConfig[];
  selectedQRLayerId: string | null;
  templateImageDimensions: { width: number; height: number } | null;
  setSelectedQRLayerId: (id: string | null) => void;
  setSelectedLayerId: (id: string | null) => void;
  setSelectedPhotoLayerId: (id: string | null) => void;
  addQRCodeLayer: () => void;
  ensureCheckNumberBelowQR?: (qrId: string) => void;
  hasCheckNumberLayer?: boolean;
  updateQRLayer: (id: string, updates: Partial<QRCodeLayerConfig>) => void;
  onCenter?: (id: string, axis: "x" | "y") => void;
  deleteQRLayer: (id: string) => void;
  t: (key: string) => string;
}

export function QRLayerSection({
  qrLayers,
  selectedQRLayerId,
  templateImageDimensions,
  setSelectedQRLayerId,
  setSelectedLayerId,
  setSelectedPhotoLayerId,
  addQRCodeLayer,
  ensureCheckNumberBelowQR,
  hasCheckNumberLayer,
  updateQRLayer,
  onCenter,
  deleteQRLayer,
  t,
}: QRLayerSectionProps) {
  const selectedQR = qrLayers.find((l) => l.id === selectedQRLayerId);

  return (
    <div className={selectedQRLayerId ? "shrink-0" : "flex min-h-0 flex-1 flex-col"}>
      {/* Section Header */}
      <div className="mb-2.5 flex shrink-0 items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-ink">QR Code Layers ({qrLayers.length})</h2>
        <Button
          variant="outline"
          size="sm"
          onClick={addQRCodeLayer}
          className="h-8 rounded-lg px-2.5 text-xs font-semibold"
        >
          <QrCode className="mr-1 size-3.5" aria-hidden="true" />
          <span>Add QR Code</span>
        </Button>
      </div>

      {/* QR Layers List */}
      <div
        className={`space-y-1.5 overflow-y-auto pr-1 ${
          selectedQRLayerId ? "max-h-48 sm:max-h-56" : "min-h-0 flex-1"
        }`}
      >
        {qrLayers.map((layer) => {
          const isSelected = selectedQRLayerId === layer.id;
          return (
            <div
              key={layer.id}
              className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition-colors ${
                isSelected
                  ? "border-brand bg-brand/5"
                  : "border-line bg-paper hover:border-ink/25 hover:bg-surface/50"
              }`}
              onClick={() => {
                setSelectedQRLayerId(layer.id);
                setSelectedLayerId(null);
                setSelectedPhotoLayerId(null);
              }}
            >
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <QrCode
                  className={`size-4 shrink-0 ${isSelected ? "text-brand-strong" : "text-ink-soft"}`}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-ink sm:text-[0.8125rem]">
                    {layer.id}
                  </div>
                  <div className="truncate text-[0.6875rem] text-ink-soft">
                    {Math.round(layer.width)}×{Math.round(layer.height)}px
                  </div>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  deleteQRLayer(layer.id);
                }}
                className="size-7 shrink-0 p-0 text-danger hover:bg-danger/10 hover:text-danger"
              >
                <Trash2 className="w-3 h-3 sm:w-4 sm:h-4" />
              </Button>
            </div>
          );
        })}
      </div>

      {/* Selected QR Properties */}
      {selectedQRLayerId && selectedQR && (
        <div className="border-t border-gray-200 dark:border-gray-800 pt-3 sm:pt-4 mt-3">
          <div className="flex items-center justify-between mb-2 sm:mb-3">
            <h3 className="text-[10px] sm:text-xs font-semibold text-blue-700 dark:text-blue-300 uppercase tracking-wide truncate">
              QR Code Settings
            </h3>
          </div>
          <div className="space-y-3">
            {/* Position */}
            <PositionControls
              x={
                (selectedQR.xPercent !== undefined && selectedQR.xPercent !== null
                  ? selectedQR.xPercent
                  : selectedQR.x / STANDARD_CANVAS_WIDTH) *
                (templateImageDimensions?.width || STANDARD_CANVAS_WIDTH)
              }
              y={
                (selectedQR.yPercent !== undefined && selectedQR.yPercent !== null
                  ? selectedQR.yPercent
                  : selectedQR.y / STANDARD_CANVAS_HEIGHT) *
                (templateImageDimensions?.height || STANDARD_CANVAS_HEIGHT)
              }
              maxX={templateImageDimensions?.width || STANDARD_CANVAS_WIDTH}
              maxY={templateImageDimensions?.height || STANDARD_CANVAS_HEIGHT}
              onChangeX={(xPx) => {
                const templateWidth = templateImageDimensions?.width || STANDARD_CANVAS_WIDTH;
                updateQRLayer(selectedQR.id, { x: xPx, xPercent: xPx / templateWidth });
              }}
              onChangeY={(yPx) => {
                const templateHeight = templateImageDimensions?.height || STANDARD_CANVAS_HEIGHT;
                updateQRLayer(selectedQR.id, { y: yPx, yPercent: yPx / templateHeight });
              }}
              onCenter={onCenter ? (axis) => onCenter(selectedQR.id, axis) : undefined}
              xLabel={`${t("configure.xPosition")} (px)`}
              yLabel={`${t("configure.yPosition")} (px)`}
              centerXLabel={t("configure.centerHorizontal")}
              centerYLabel={t("configure.centerVertical")}
            />

            {/* Size */}
            <div>
              <Label className="text-xs">Size (px)</Label>
              <Input
                type="number"
                min="50"
                max={Math.min(
                  templateImageDimensions?.width || STANDARD_CANVAS_WIDTH,
                  templateImageDimensions?.height || STANDARD_CANVAS_HEIGHT,
                )}
                step="1"
                value={Math.round(
                  (selectedQR.widthPercent !== undefined && selectedQR.widthPercent !== null
                    ? selectedQR.widthPercent
                    : selectedQR.width / STANDARD_CANVAS_WIDTH) *
                    (templateImageDimensions?.width || STANDARD_CANVAS_WIDTH),
                )}
                onChange={(e) => {
                  const templateWidth = templateImageDimensions?.width || STANDARD_CANVAS_WIDTH;
                  const templateHeight = templateImageDimensions?.height || STANDARD_CANVAS_HEIGHT;
                  const size = Number(e.target.value);
                  updateQRLayer(selectedQR.id, {
                    width: size,
                    height: size,
                    widthPercent: size / templateWidth,
                    heightPercent: size / templateHeight,
                  });
                }}
                className="h-8 text-xs"
              />
            </div>

            {/* Transparent Background */}
            <div className="flex items-center justify-between">
              <Label className="text-xs">Transparent Background</Label>
              <label className="flex items-center gap-2 text-[11px]">
                <input
                  type="checkbox"
                  checked={selectedQR.backgroundColor === "transparent"}
                  onChange={(e) =>
                    updateQRLayer(selectedQR.id, {
                      backgroundColor: e.target.checked ? "transparent" : "#FFFFFF",
                    })
                  }
                  className="h-3 w-3 rounded border-gray-300 dark:border-gray-600"
                />
                <span className="text-gray-600 dark:text-gray-300">No white box</span>
              </label>
            </div>

            {/* Layer Order */}
            <div>
              <Label className="text-xs">Layer Order</Label>
              <Select
                value={selectedQR.zIndex >= 100 ? "front" : "back"}
                onValueChange={(value) =>
                  updateQRLayer(selectedQR.id, { zIndex: value === "front" ? 101 : 50 })
                }
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="front">Front (Above Text)</SelectItem>
                  <SelectItem value="back">Back (Below Text)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {ensureCheckNumberBelowQR && (
              <div className="space-y-2 border-t border-line pt-3">
                <button
                  type="button"
                  onClick={() => ensureCheckNumberBelowQR(selectedQR.id)}
                  className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-line bg-paper px-3 text-xs font-semibold text-ink transition-colors hover:border-brand/50 hover:bg-surface hover:text-brand-strong"
                >
                  <Hash className="size-3.5 text-brand" aria-hidden="true" />
                  <span>
                    {t(
                      hasCheckNumberLayer
                        ? "configure.qr.alignCheckCode"
                        : "configure.qr.addCheckCode",
                    )}
                  </span>
                </button>
                <p className="text-[0.6875rem] leading-relaxed text-ink-soft">
                  {t("configure.qr.autoHint")}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
