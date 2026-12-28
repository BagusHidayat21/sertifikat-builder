"use client";

import Image from "next/image";
import { STANDARD_CANVAS_HEIGHT, STANDARD_CANVAS_WIDTH } from "@/lib/constants/canvas";
import { proxiedTemplateAssetUrl } from "@/lib/render/utils/template-asset-url";
import type { PhotoLayerConfig } from "@/types/template-layout";

interface CanvasPhotoLayerItemProps {
  layer: PhotoLayerConfig;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onPointerDown: (id: string, e: React.PointerEvent | React.MouseEvent) => void;
}

function getPhotoMaskStyle(mask: PhotoLayerConfig["mask"]): React.CSSProperties {
  if (!mask || mask.type === "none") return {};
  if (mask.type === "circle" || mask.type === "ellipse") return { borderRadius: "50%" };
  if (mask.type === "roundedRect") {
    return { borderRadius: mask.borderRadius ? `${mask.borderRadius}px` : "8px" };
  }
  return {};
}

export function CanvasPhotoLayerItem({
  layer,
  isSelected,
  onSelect,
  onPointerDown,
}: CanvasPhotoLayerItemProps) {
  const layerXPercent =
    layer.xPercent !== undefined && layer.xPercent !== null
      ? layer.xPercent
      : layer.x! / STANDARD_CANVAS_WIDTH;
  const layerYPercent =
    layer.yPercent !== undefined && layer.yPercent !== null
      ? layer.yPercent
      : layer.y! / STANDARD_CANVAS_HEIGHT;

  return (
    <div
      className="absolute"
      style={{
        left: `${layerXPercent * 100}%`,
        top: `${layerYPercent * 100}%`,
        width: `${layer.widthPercent * 100}%`,
        height: `${layer.heightPercent * 100}%`,
        transform: `rotate(${layer.rotation}deg)`,
        opacity: layer.opacity,
        zIndex: layer.zIndex,
        cursor: isSelected ? "move" : "pointer",
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(layer.id);
      }}
      onPointerDown={(e) => {
        if (!isSelected) {
          e.stopPropagation();
          onSelect(layer.id);
        } else {
          onPointerDown(layer.id, e);
        }
      }}
    >
      <Image
        src={proxiedTemplateAssetUrl(layer.src)}
        alt={layer.id}
        fill
        unoptimized
        style={{
          width: "100%",
          height: "100%",
          objectFit: layer.fitMode,
          ...getPhotoMaskStyle(layer.mask),
          userSelect: "none",
          pointerEvents: "none",
        }}
        draggable={false}
      />
      {isSelected && (
        <div
          style={{
            position: "absolute",
            inset: -2,
            border: "2px solid #a855f7",
            borderRadius:
              layer.mask?.type === "circle" || layer.mask?.type === "ellipse"
                ? "50%"
                : layer.mask?.type === "roundedRect"
                  ? "8px"
                  : "0",
            pointerEvents: "none",
          }}
        />
      )}
    </div>
  );
}
