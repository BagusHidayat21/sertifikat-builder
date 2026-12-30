"use client";

import Image from "next/image";
import { QrCode } from "lucide-react";
import { STANDARD_CANVAS_HEIGHT, STANDARD_CANVAS_WIDTH } from "@/lib/constants/canvas";
import { getQRPreviewUrl } from "@/features/templates/storage";
import type { QRCodeLayerConfig } from "@/types/template-layout";
import type { ResizeDirection } from "./CanvasTextLayerItem";

interface CanvasQRLayerItemProps {
  layer: QRCodeLayerConfig;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onPointerDown: (id: string, e: React.PointerEvent | React.MouseEvent) => void;
  onResizePointerDown: (id: string, e: React.PointerEvent, direction: ResizeDirection) => void;
}

export function CanvasQRLayerItem({
  layer,
  isSelected,
  onSelect,
  onPointerDown,
  onResizePointerDown,
}: CanvasQRLayerItemProps) {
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
      className="absolute flex items-center justify-center"
      style={{
        left: `${layerXPercent * 100}%`,
        top: `${layerYPercent * 100}%`,
        width: `${layer.widthPercent * 100}%`,
        height: `${layer.heightPercent * 100}%`,
        transform: `rotate(${layer.rotation}deg)`,
        opacity: layer.opacity,
        zIndex: layer.zIndex,
        cursor: isSelected ? "move" : "pointer",
        backgroundColor: "#FFFFFF",
        border: isSelected ? "3px solid #3b82f6" : "1px solid #e5e7eb",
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
        src={getQRPreviewUrl()}
        alt="QR Code Preview"
        width={200}
        height={200}
        className="w-full h-full object-contain p-1"
        onError={(e) => {
          const target = e.target as HTMLImageElement;
          target.style.display = "none";
          const fallback = target.nextElementSibling as HTMLElement;
          if (fallback) fallback.style.display = "flex";
        }}
      />
      <div
        className="flex flex-col items-center justify-center w-full h-full p-2"
        style={{ display: "none" }}
      >
        <QrCode className="w-1/2 h-1/2 text-black" />
        <span className="text-[8px] mt-1 font-mono text-black">QR Code</span>
      </div>
      {isSelected && (
        <>
          <div
            style={{
              position: "absolute",
              inset: -2,
              border: "2px dashed #3b82f6",
              borderRadius: "4px",
              pointerEvents: "none",
            }}
          />
          <div
            className="absolute -bottom-3 -right-3 w-6 h-6 cursor-nwse-resize group"
            style={{ userSelect: "none", touchAction: "none", zIndex: 1000 }}
            onPointerDown={(e) => onResizePointerDown(layer.id, e, "corner")}
          >
            <div className="w-3 h-3 bg-blue-500 rounded-full absolute bottom-0 right-0 border-2 border-white shadow-md" />
          </div>
          <div
            className="absolute -bottom-3 -left-3 w-6 h-6 cursor-nesw-resize group"
            style={{ userSelect: "none", touchAction: "none", zIndex: 1000 }}
            onPointerDown={(e) => onResizePointerDown(layer.id, e, "corner")}
          >
            <div className="w-3 h-3 bg-blue-500 rounded-full absolute bottom-0 left-0 border-2 border-white shadow-md" />
          </div>
          <div
            className="absolute -top-3 -right-3 w-6 h-6 cursor-nesw-resize group"
            style={{ userSelect: "none", touchAction: "none", zIndex: 1000 }}
            onPointerDown={(e) => onResizePointerDown(layer.id, e, "corner")}
          >
            <div className="w-3 h-3 bg-blue-500 rounded-full absolute top-0 right-0 border-2 border-white shadow-md" />
          </div>
          <div
            className="absolute -top-3 -left-3 w-6 h-6 cursor-nwse-resize group"
            style={{ userSelect: "none", touchAction: "none", zIndex: 1000 }}
            onPointerDown={(e) => onResizePointerDown(layer.id, e, "corner")}
          >
            <div className="w-3 h-3 bg-blue-500 rounded-full absolute top-0 left-0 border-2 border-white shadow-md" />
          </div>
          <div
            className="absolute top-0 -right-2 w-4 h-full cursor-ew-resize"
            style={{ userSelect: "none", touchAction: "none", zIndex: 999 }}
            onPointerDown={(e) => onResizePointerDown(layer.id, e, "right")}
          />
          <div
            className="absolute top-0 -left-2 w-4 h-full cursor-ew-resize"
            style={{ userSelect: "none", touchAction: "none", zIndex: 999 }}
            onPointerDown={(e) => onResizePointerDown(layer.id, e, "left")}
          />
          <div
            className="absolute -bottom-2 left-0 h-4 w-full cursor-ns-resize"
            style={{ userSelect: "none", touchAction: "none", zIndex: 999 }}
            onPointerDown={(e) => onResizePointerDown(layer.id, e, "bottom")}
          />
          <div
            className="absolute -top-2 left-0 h-4 w-full cursor-ns-resize"
            style={{ userSelect: "none", touchAction: "none", zIndex: 999 }}
            onPointerDown={(e) => onResizePointerDown(layer.id, e, "top")}
          />
        </>
      )}
    </div>
  );
}
