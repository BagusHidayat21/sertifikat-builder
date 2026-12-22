import { STANDARD_CANVAS_HEIGHT, STANDARD_CANVAS_WIDTH } from "@/lib/constants/canvas";
import type { TemplateLayoutConfig, TextLayerConfig } from "@/types/template-layout";

const DEFAULT_DESCRIPTION =
  "Penghargaan diberikan kepada yang bersangkutan atas dedikasi dan kontribusinya";

function ensureDescriptionLayer(layers: readonly TextLayerConfig[]): TextLayerConfig[] {
  const hasDesc = layers.some((l) => l.id === "description");
  const next = layers.map((l) =>
    l.id === "description"
      ? { ...l, defaultText: l.defaultText || DEFAULT_DESCRIPTION, useDefaultText: true }
      : l,
  );
  if (!hasDesc) {
    next.push({
      id: "description",
      x: 400,
      y: 390,
      xPercent: 400 / STANDARD_CANVAS_WIDTH,
      yPercent: 390 / STANDARD_CANVAS_HEIGHT,
      fontSize: 18,
      color: "#000000",
      fontWeight: "normal",
      fontFamily: "Arial",
      textAlign: "center",
      maxWidth: 480,
      lineHeight: 1.4,
      visible: true,
      defaultText: DEFAULT_DESCRIPTION,
      useDefaultText: true,
    } as TextLayerConfig);
  }
  return next;
}

/**
 * Pure v1.0 -> v1.1 migration ensuring both sides carry a `description` layer with default text.
 * Never mutates the input layout object.
 */
export function migrateLayoutToV11(
  layout: TemplateLayoutConfig | null,
): TemplateLayoutConfig | null {
  if (!layout || layout.version === "1.1") return layout;
  return {
    ...layout,
    ...(layout.certificate?.textLayers
      ? {
          certificate: {
            ...layout.certificate,
            textLayers: ensureDescriptionLayer(layout.certificate.textLayers),
          },
        }
      : {}),
    ...(layout.score?.textLayers
      ? {
          score: {
            ...layout.score,
            textLayers: ensureDescriptionLayer(layout.score.textLayers),
          },
        }
      : {}),
  };
}
