import { registerCertificateFonts } from "../certificate-fonts";

interface FontUse {
  fontFamily?: string;
  fontWeight?: string;
  fontSize?: number;
  fontStyle?: string;
}

/** Longest we wait for glyph metrics to become valid after the fonts report ready. */
const METRICS_TIMEOUT_MS = 200;

function canvasFontStyle(style: string | undefined): string {
  // Decorations are drawn by the renderer; they are not font faces.
  return style === "italic" || style === "oblique" ? style : "normal";
}

function fontSpec(use: FontUse): string {
  const style = canvasFontStyle(use.fontStyle);
  return `${style} ${use.fontWeight || "normal"} ${use.fontSize || 16}px ${use.fontFamily || "Arial"}`;
}

/** True once the canvas can measure real glyphs with this font (no negative or zero metrics). */
function hasValidMetrics(ctx: CanvasRenderingContext2D, spec: string): boolean {
  ctx.font = spec;
  const m = ctx.measureText("Hg");
  return (
    Number.isFinite(m.actualBoundingBoxAscent) &&
    m.actualBoundingBoxAscent > 0 &&
    Number.isFinite(m.actualBoundingBoxDescent) &&
    m.actualBoundingBoxDescent > 0
  );
}

// A timer, not requestAnimationFrame: frames stop in a background tab, and a batch must keep going.
const nextTick = () => new Promise<void>((resolve) => setTimeout(resolve, 16));

/**
 * Loads every font face a render needs: each layer's own face and the faces of its rich-text
 * spans, by family, weight and style. Resolves when the browser has them and the canvas can
 * measure them; it no longer sleeps a fixed 200 ms.
 */
export async function loadFontsForTextLayers(
  textLayers: (FontUse & { richText?: FontUse[] })[],
): Promise<void> {
  // Without registered faces, document.fonts.check() reports "nothing to load" and the canvas
  // silently falls back to a system font (pages outside the legacy layout load no Poppins).
  registerCertificateFonts();
  const specs = new Set<string>();
  for (const layer of textLayers) {
    specs.add(fontSpec(layer));
    for (const span of layer.richText ?? []) {
      specs.add(
        fontSpec({
          fontFamily: span.fontFamily,
          fontWeight: span.fontWeight || layer.fontWeight,
          fontSize: span.fontSize || layer.fontSize,
          fontStyle: span.fontStyle,
        }),
      );
    }
  }

  // Always load(): it resolves at once for loaded faces, while check() can report true for a face
  // that is still loading (Chromium), which let the first render measure with a fallback font.
  await Promise.all(
    [...specs].map(async (spec) => {
      try {
        await document.fonts.load(spec);
      } catch {
        // Font may not be available; the canvas falls back to a system font.
      }
    }),
  );
  await document.fonts.ready;

  // Some browsers report fonts ready before canvas TextMetrics are valid. Wait for the metrics
  // themselves (bounded) instead of sleeping a fixed time.
  const probe = document.createElement("canvas").getContext("2d");
  if (!probe) return;
  const started = performance.now();
  while (
    [...specs].some((spec) => !hasValidMetrics(probe, spec)) &&
    performance.now() - started < METRICS_TIMEOUT_MS
  ) {
    await nextTick();
  }
}
