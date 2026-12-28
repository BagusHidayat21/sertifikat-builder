"use client";

import { AlignCenterHorizontal, AlignCenterVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { STANDARD_CANVAS_HEIGHT, STANDARD_CANVAS_WIDTH } from "@/lib/constants/canvas";
import type { TextLayer } from "@/features/templates/hooks/useConfigurePage";

interface TextLayerPositionSectionProps {
  selectedLayer: TextLayer;
  templateImageDimensions: { width: number; height: number } | null;
  updateLayer: (id: string, updates: Partial<TextLayer>) => void;
  onCenter?: (axis: "x" | "y") => void;
  labelClass: string;
  inputClass: string;
  t: (key: string) => string;
}

export function TextLayerPositionSection({
  selectedLayer,
  templateImageDimensions,
  updateLayer,
  onCenter,
  labelClass,
  inputClass,
  t,
}: TextLayerPositionSectionProps) {
  const xValue = Math.round(
    (selectedLayer.xPercent !== undefined && selectedLayer.xPercent !== null
      ? selectedLayer.xPercent
      : (selectedLayer.x || 0) / STANDARD_CANVAS_WIDTH) *
      (templateImageDimensions?.width || STANDARD_CANVAS_WIDTH),
  );
  const yValue = Math.round(
    (selectedLayer.yPercent !== undefined && selectedLayer.yPercent !== null
      ? selectedLayer.yPercent
      : (selectedLayer.y || 0) / STANDARD_CANVAS_HEIGHT) *
      (templateImageDimensions?.height || STANDARD_CANVAS_HEIGHT),
  );

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label className={labelClass}>{t("configure.xPosition")}</Label>
          <Input
            type="number"
            value={xValue}
            onChange={(e) => {
              const newX = parseInt(e.target.value) || 0;
              const templateWidth = templateImageDimensions?.width || STANDARD_CANVAS_WIDTH;
              updateLayer(selectedLayer.id, { x: newX, xPercent: newX / templateWidth });
            }}
            className={inputClass}
          />
        </div>
        <div>
          <Label className={labelClass}>{t("configure.yPosition")}</Label>
          <Input
            type="number"
            value={yValue}
            onChange={(e) => {
              const newY = parseInt(e.target.value) || 0;
              const templateHeight = templateImageDimensions?.height || STANDARD_CANVAS_HEIGHT;
              updateLayer(selectedLayer.id, { y: newY, yPercent: newY / templateHeight });
            }}
            className={inputClass}
          />
        </div>
      </div>
      {onCenter && (
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onCenter("x")}
            className="h-8 gap-1.5 rounded-lg text-xs"
            title={t("configure.centerHorizontal")}
          >
            <AlignCenterHorizontal className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{t("configure.centerHorizontal")}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onCenter("y")}
            className="h-8 gap-1.5 rounded-lg text-xs"
            title={t("configure.centerVertical")}
          >
            <AlignCenterVertical className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{t("configure.centerVertical")}</span>
          </Button>
        </div>
      )}
    </div>
  );
}
