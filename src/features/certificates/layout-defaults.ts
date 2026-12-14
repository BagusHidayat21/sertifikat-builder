import type { TemplateDefaults, PhotoLayerDefault } from "@/lib/constants/template-defaults";
import { STANDARD_CANVAS_WIDTH, STANDARD_CANVAS_HEIGHT } from "@/lib/constants/canvas";
import type { PhotoLayerConfig, TemplateLayoutConfig } from "@/types/template-layout";

/**
 * The front side of a saved layout as the render defaults generation works from: legacy
 * coordinates migrated, text and photo layers copied. Null when the layout has no front side
 * (older templates keep their defaults in localStorage instead).
 */
export function layoutToCertificateDefaults(
  template: { id: string; name: string },
  layoutConfig: TemplateLayoutConfig | null | undefined,
): TemplateDefaults | null {
  if (!layoutConfig || !layoutConfig.certificate) return null;

  const textLayers = layoutConfig.certificate.textLayers.map((layer) => ({
    ...layer,
    x: layer.x !== undefined ? layer.x : (layer.xPercent || 0) * STANDARD_CANVAS_WIDTH,
    y: layer.y !== undefined ? layer.y : (layer.yPercent || 0) * STANDARD_CANVAS_HEIGHT,
    xPercent:
      layer.xPercent !== undefined ? layer.xPercent : (layer.x || 0) / STANDARD_CANVAS_WIDTH,
    yPercent:
      layer.yPercent !== undefined ? layer.yPercent : (layer.y || 0) / STANDARD_CANVAS_HEIGHT,
    maxWidth: layer.maxWidth || 300,
    lineHeight: layer.lineHeight || 1.2,
    fontStyle: layer.fontStyle || "normal",
    fontWeight: layer.fontWeight || "normal",
  }));

  const photoLayersRaw =
    layoutConfig.certificate.photoLayers ||
    (layoutConfig as unknown as { photoLayers?: PhotoLayerConfig[] }).photoLayers;
  const photoLayers: PhotoLayerDefault[] = (photoLayersRaw || []).map((l: PhotoLayerConfig) => ({
    id: l.id,
    type: l.type,
    src: l.src,
    x: l.x,
    y: l.y,
    xPercent: l.xPercent,
    yPercent: l.yPercent,
    width: l.width,
    height: l.height,
    widthPercent: l.widthPercent,
    heightPercent: l.heightPercent,
    zIndex: l.zIndex,
    fitMode: l.fitMode,
    crop: l.crop,
    mask: l.mask,
    opacity: l.opacity,
    rotation: l.rotation,
    maintainAspectRatio: l.maintainAspectRatio,
    originalWidth: l.originalWidth,
    originalHeight: l.originalHeight,
    storagePath: l.storagePath,
    visible: l.visible,
    layer: l.layer,
  }));

  return {
    templateId: template.id,
    templateName: template.name,
    textLayers,
    overlayImages: layoutConfig.certificate.overlayImages,
    photoLayers,
    savedAt: layoutConfig.lastSavedAt,
  };
}
