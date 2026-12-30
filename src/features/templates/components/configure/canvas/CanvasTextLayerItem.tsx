"use client";

import { STANDARD_CANVAS_HEIGHT, STANDARD_CANVAS_WIDTH } from "@/lib/constants/canvas";
import { DUMMY_DATA } from "@/features/templates/hooks/useConfigurePage";
import { replaceSystemPreviewTokens } from "@/features/templates/system-variables";
import { fitLayerSingleLine, isRecipientNameLayer } from "@/lib/render/utils/fit-text";
import { applyTextTransform, applyTextTransformToRichText } from "@/lib/render/utils/text-case";
import type { TextLayerConfig } from "@/types/template-layout";

export type ResizeDirection = "right" | "left" | "top" | "bottom" | "corner";

interface CanvasTextLayerItemProps {
  layer: TextLayerConfig;
  isSelected: boolean;
  templateWidth: number;
  canvasScale: number;
  isDesktop: boolean;
  isTablet: boolean;
  configMode: "certificate" | "score";
  previewTexts: Record<string, string>;
  onSelect: (id: string) => void;
  onPointerDown: (id: string, e: React.PointerEvent) => void;
  onResizePointerDown: (id: string, e: React.PointerEvent, direction: ResizeDirection) => void;
}

function getTextLayerTransform(
  layer: TextLayerConfig,
  configMode: "certificate" | "score",
  canvasScale: number,
  isDesktop: boolean,
  isTablet: boolean,
): string {
  const isSpecialLayer = layer.id === "certificate_no" || layer.id === "issue_date";
  const isNilaiPrestasiLayer =
    configMode === "score" &&
    ["Nilai / Prestasi"].includes(layer.id) &&
    (layer.textAlign === "left" || !layer.textAlign);
  const isKompetensiLayer =
    configMode === "score" &&
    (layer.id === "kompetensi" ||
      layer.id === "Kompetensi" ||
      layer.id.toLowerCase().includes("kompetensi")) &&
    !layer.id.toLowerCase().includes("nilai") &&
    (layer.textAlign === "left" || !layer.textAlign);

  if (isSpecialLayer || isNilaiPrestasiLayer || isKompetensiLayer) {
    if (isTablet && (layer.id === "certificate_no" || layer.id === "issue_date")) {
      let tabletHorizontalOffset = 0;
      let tabletVerticalOffset = -50;
      if (canvasScale < 1.0) {
        const iPadProScale = 0.948;
        const relativeScaleDiff = iPadProScale - canvasScale;
        tabletHorizontalOffset = -0.1 + -(relativeScaleDiff * 2);
        if (layer.id === "issue_date") {
          tabletVerticalOffset = -50 + (0.05 + relativeScaleDiff * 1);
        }
      } else if (canvasScale > 1.0) {
        tabletHorizontalOffset = (canvasScale - 1.0) * 1;
      }
      return `translate(${tabletHorizontalOffset}%, ${tabletVerticalOffset}%)`;
    }
    if (!isDesktop && !isTablet) {
      let mobileVerticalOffset = -50;
      let mobileHorizontalOffset = 0;
      if (canvasScale < 1.0) {
        const scaleDifference = 1.0 - canvasScale;
        if (layer.id === "issue_date" && configMode === "certificate") {
          mobileVerticalOffset = -45 + scaleDifference * 2.5;
          mobileHorizontalOffset = -(scaleDifference * 2);
        } else if (layer.id === "issue_date" && configMode === "score") {
          mobileVerticalOffset = -49.5 + scaleDifference * 2.5;
          mobileHorizontalOffset = -(scaleDifference * 5);
        } else if (layer.id === "certificate_no") {
          mobileVerticalOffset = -40 - scaleDifference * 1;
          mobileHorizontalOffset = -2 - scaleDifference * 1;
        } else if (isNilaiPrestasiLayer) {
          mobileVerticalOffset = -10 - scaleDifference * 40;
          mobileHorizontalOffset = 10 - scaleDifference * 15;
        } else if (isKompetensiLayer) {
          mobileVerticalOffset = -50 - scaleDifference * 3;
          mobileHorizontalOffset = -1 - scaleDifference * 1;
        }
      } else if (canvasScale > 1.0) {
        const scaleDifference = canvasScale - 1.0;
        mobileVerticalOffset = -50 + scaleDifference * 10;
        mobileHorizontalOffset = scaleDifference * 5;
      }
      return `translate(${mobileHorizontalOffset}%, ${mobileVerticalOffset}%)`;
    }
    return "translate(0%, -50%)";
  }

  switch (layer.textAlign) {
    case "center":
      return "translate(-50%, -50%)";
    case "right":
      return "translate(-100%, -50%)";
    default:
      return "translate(0%, -50%)";
  }
}

const DECORATION_STYLES = ["underline", "line-through", "overline"];

export function CanvasTextLayerItem({
  layer,
  isSelected,
  templateWidth,
  canvasScale,
  isDesktop,
  isTablet,
  configMode,
  previewTexts,
  onSelect,
  onPointerDown,
  onResizePointerDown,
}: CanvasTextLayerItemProps) {
  const rawPlainText =
    previewTexts[layer.id] ||
    layer.defaultText ||
    DUMMY_DATA[layer.id as keyof typeof DUMMY_DATA] ||
    layer.id;
  const plainText = replaceSystemPreviewTokens(
    applyTextTransform(rawPlainText, layer.textTransform, {
      preservePlaceholders: true,
    }),
  );

  const layerXPercent =
    layer.xPercent !== undefined && layer.xPercent !== null
      ? layer.xPercent
      : layer.x / STANDARD_CANVAS_WIDTH;
  const layerYPercent =
    layer.yPercent !== undefined && layer.yPercent !== null
      ? layer.yPercent
      : layer.y / STANDARD_CANVAS_HEIGHT;

  const isSpecialNoWrap =
    layer.id === "certificate_no" ||
    layer.id === "issue_date" ||
    (configMode === "score" && layer.id === "Nilai / Prestasi");
  const shouldFitSingleLine =
    Boolean(layer.shrinkToFit ?? isRecipientNameLayer(layer)) &&
    !(layer.richText && layer.hasInlineFormatting) &&
    Boolean(layer.maxWidth);
  const fitted = shouldFitSingleLine
    ? fitLayerSingleLine({
        text: plainText,
        maxWidth: layer.maxWidth ?? 300,
        fontSize: layer.fontSize,
        fontFamily: layer.fontFamily,
        fontWeight: layer.fontWeight,
        fontStyle: layer.fontStyle,
        letterSpacing: layer.letterSpacing,
      })
    : null;

  const effectiveFontSize = fitted ? fitted.fontSize : layer.fontSize;
  const templateScale = templateWidth / STANDARD_CANVAS_WIDTH;
  const domScale = isDesktop ? templateScale : templateScale * canvasScale;
  const widthCompensation =
    !isDesktop && layer.maxWidth ? (layer.id === "description" ? 1.06 : 1.035) : 1;

  const baseStyle = layer.fontStyle || "normal";
  const isBaseDecoration = DECORATION_STYLES.includes(baseStyle);

  const renderedContent = fitted
    ? fitted.text
    : layer.richText && layer.hasInlineFormatting
      ? applyTextTransformToRichText(layer.richText, layer.textTransform, {
          preservePlaceholders: true,
        }).map((span, idx) => {
          const style = span.fontStyle || layer.fontStyle || "normal";
          const isDecoration = DECORATION_STYLES.includes(style);
          return (
            <span
              key={idx}
              style={{
                fontWeight: span.fontWeight || layer.fontWeight,
                fontFamily: span.fontFamily || layer.fontFamily,
                fontSize: span.fontSize ? `${span.fontSize * domScale}px` : undefined,
                color: span.color || layer.color,
                fontStyle: isDecoration ? "normal" : style,
                textDecoration: isDecoration ? style : layer.textDecoration || "none",
              }}
            >
              {replaceSystemPreviewTokens(span.text)}
            </span>
          );
        })
      : plainText;

  return (
    <div
      className="absolute"
      style={{
        left: `${layerXPercent * 100}%`,
        top: `${layerYPercent * 100}%`,
        transform: getTextLayerTransform(layer, configMode, canvasScale, isDesktop, isTablet),
        zIndex: isSelected ? 10 : 1,
      }}
    >
      <div
        className={`relative cursor-move transition-all ${isSelected ? "bg-blue-50/30" : 'before:content-[""] before:absolute before:inset-[-12px] before:z-[-1]'}`}
        style={{
          fontSize: `${effectiveFontSize * domScale}px`,
          width: layer.maxWidth ? `${layer.maxWidth * domScale * widthCompensation}px` : "auto",
          maxWidth: layer.maxWidth ? `${layer.maxWidth * domScale * widthCompensation}px` : "none",
          minHeight: `${effectiveFontSize * (layer.lineHeight || 1.2) * domScale}px`,
          letterSpacing: layer.letterSpacing ? `${layer.letterSpacing * domScale}px` : undefined,
          color: layer.color,
          fontWeight: layer.fontWeight,
          fontFamily: layer.fontFamily,
          fontStyle: isBaseDecoration ? "normal" : baseStyle,
          textDecoration: isBaseDecoration ? baseStyle : layer.textDecoration || "none",
          textAlign: isSpecialNoWrap ? "left" : layer.textAlign || "left",
          whiteSpace:
            isSpecialNoWrap || shouldFitSingleLine
              ? "nowrap"
              : layer.maxWidth
                ? "normal"
                : "nowrap",
          lineHeight: layer.lineHeight || 1.2,
          textOverflow: isSpecialNoWrap ? "ellipsis" : "clip",
          overflow: isSpecialNoWrap ? "hidden" : "visible",
          wordWrap: isSpecialNoWrap || shouldFitSingleLine ? "normal" : "break-word",
          overflowWrap: isSpecialNoWrap || shouldFitSingleLine ? "normal" : "break-word",
          userSelect: "none",
          padding: "0px",
          border: isSelected ? "5px dashed #3b82f6" : "5px dashed transparent",
          borderRadius: "4px",
          boxSizing: "border-box",
          boxShadow: isSelected ? "0 0 0 1px rgba(59, 130, 246, 0.2)" : "none",
          touchAction: "none",
          WebkitTouchCallout: "none",
          WebkitUserSelect: "none",
          cursor: isSelected ? "move" : "pointer",
          position: "relative",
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
        {renderedContent}
      </div>

      {isSelected && (
        <>
          <div
            className="absolute top-0 -right-2 w-4 h-full cursor-ew-resize"
            style={{ userSelect: "none", touchAction: "none" }}
            onPointerDown={(e) => onResizePointerDown(layer.id, e, "right")}
          />
          <div
            className="absolute -bottom-2 left-0 h-4 w-full cursor-ns-resize"
            style={{ userSelect: "none", touchAction: "none" }}
            onPointerDown={(e) => onResizePointerDown(layer.id, e, "bottom")}
          />
          <div
            className="absolute -bottom-2 -right-2 w-4 h-4 cursor-nwse-resize group"
            style={{ userSelect: "none", touchAction: "none" }}
            onPointerDown={(e) => onResizePointerDown(layer.id, e, "corner")}
          >
            <div className="w-2 h-2 bg-blue-500 rounded-full absolute bottom-0 right-0 opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
          <div
            className="absolute -bottom-2 -left-2 w-4 h-4 cursor-nesw-resize group"
            style={{ userSelect: "none", touchAction: "none" }}
            onPointerDown={(e) => onResizePointerDown(layer.id, e, "corner")}
          >
            <div className="w-2 h-2 bg-blue-500 rounded-full absolute bottom-0 left-0 opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
          <div
            className="absolute -top-2 -right-2 w-4 h-4 cursor-nesw-resize group"
            style={{ userSelect: "none", touchAction: "none" }}
            onPointerDown={(e) => onResizePointerDown(layer.id, e, "corner")}
          >
            <div className="w-2 h-2 bg-blue-500 rounded-full absolute top-0 right-0 opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
          <div
            className="absolute -top-2 -left-2 w-4 h-4 cursor-nwse-resize group"
            style={{ userSelect: "none", touchAction: "none" }}
            onPointerDown={(e) => onResizePointerDown(layer.id, e, "corner")}
          >
            <div className="w-2 h-2 bg-blue-500 rounded-full absolute top-0 left-0 opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
          <div
            className="absolute top-0 -left-2 w-4 h-full cursor-ew-resize"
            style={{ userSelect: "none", touchAction: "none" }}
            onPointerDown={(e) => onResizePointerDown(layer.id, e, "left")}
          />
          <div
            className="absolute -top-2 left-0 h-4 w-full cursor-ns-resize"
            style={{ userSelect: "none", touchAction: "none" }}
            onPointerDown={(e) => onResizePointerDown(layer.id, e, "top")}
          />
        </>
      )}
    </div>
  );
}
