/**
 * Certificate Renderer Utility
 * Renders certificate template + text layers + QR codes to PNG DataURL
 * Reusable across Generate page and Quick Generate modal
 */

import { STANDARD_CANVAS_WIDTH } from "@/lib/constants/canvas";
import type { PrintLayer } from "@/types/template-layout";
import type {
  LayerBox,
  RenderCertificateParams,
  RenderedCertificate,
  RenderLineLayer,
  RenderPhotoLayer,
  RenderQRLayer,
  RenderTextLayer,
} from "./certificate-render-types";
import { drawTextLayer } from "./draw-text-layer";
import { isDrawnIn, printLayerOf, type RenderMode } from "./print-mode";
import { loadFontsForTextLayers } from "./utils/font-loader";
import { loadImage } from "./utils/image-loader";
import { renderPhotoLayer } from "./utils/photo-render";
import { renderQRLayer } from "./utils/qr-render";

export type {
  LayerBox,
  RenderCertificateParams,
  RenderedCertificate,
  RenderLineLayer,
  RenderPhotoLayer,
  RenderQRLayer,
  RenderTextLayer,
} from "./certificate-render-types";

/**
 * Render certificate to PNG DataURL
 * @param params - Render parameters
 * @returns PNG DataURL
 */
export async function renderCertificateToDataURL(params: RenderCertificateParams): Promise<string> {
  const { canvas } = await renderCertificate(params);
  return canvas.toDataURL("image/png", 1.0);
}

/**
 * Render certificate to a canvas and report where every layer landed.
 * `renderCertificateToDataURL` is the PNG wrapper around this.
 */
export async function renderCertificate(
  params: RenderCertificateParams,
  options: {
    mode?: RenderMode;
    ink?: string;
    backgroundLayer?: PrintLayer;
  } = {},
): Promise<RenderedCertificate> {
  // CRITICAL: Wait for fonts to load before rendering
  await loadFontsForTextLayers(params.textLayers);

  const img = await loadImage(params.templateImageUrl);
  const finalWidth = params.width ?? img.naturalWidth;
  const finalHeight = params.height ?? img.naturalHeight;

  const canvas = document.createElement("canvas");
  canvas.width = finalWidth;
  canvas.height = finalHeight;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Failed to get canvas context");
  }

  const mode = options.mode ?? "full";
  if (isDrawnIn(mode, options.backgroundLayer ?? "preprinted")) {
    if (options.ink) {
      ctx.save();
      ctx.filter = "grayscale(1)";
      ctx.drawImage(img, 0, 0, finalWidth, finalHeight);
      ctx.restore();
    } else {
      ctx.drawImage(img, 0, 0, finalWidth, finalHeight);
    }
  } else {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, finalWidth, finalHeight);
  }

  const boxes = await drawCertificateLayers(ctx, params, finalWidth, finalHeight, {
    mode,
    ink: options.ink,
  });

  return { canvas, boxes };
}

function drawLineLayer(
  ctx: CanvasRenderingContext2D,
  line: RenderLineLayer,
  finalWidth: number,
  finalHeight: number,
  scaleFactor: number,
  ink?: string,
): void {
  const thickness = Math.max(0.5, line.thickness * scaleFactor);
  ctx.fillStyle = (!line.keepColor && ink) || line.color || "#000000";
  // fillRect, so the vector PDF records it as a rectangle (see recording-context).
  if (line.heightPercent) {
    ctx.fillRect(
      line.xPercent * finalWidth - thickness / 2,
      line.yPercent * finalHeight,
      thickness,
      line.heightPercent * finalHeight,
    );
  } else {
    ctx.fillRect(
      line.xPercent * finalWidth,
      line.yPercent * finalHeight - thickness / 2,
      line.widthPercent * finalWidth,
      thickness,
    );
  }
}

/**
 * Draws the photo, QR and text layers onto `ctx` (the background is the caller's job).
 * Shared by the PNG renderer and the vector PDF renderer, which passes a recording context
 * and draws QR codes itself (`skipQr`).
 */
export async function drawCertificateLayers(
  ctx: CanvasRenderingContext2D,
  params: RenderCertificateParams,
  finalWidth: number,
  finalHeight: number,
  options: {
    skipQr?: boolean;
    /** `print` leaves out what is already on pre-printed paper; positions stay the same. */
    mode?: RenderMode;
    /**
     * Single-ink printing (e.g. "#000000"): text and lines are drawn in this colour, except layers
     * marked `keepColor`. Positions are unchanged.
     */
    ink?: string;
  } = {},
): Promise<LayerBox[]> {
  const mode = options.mode ?? "full";
  const photoLayers = params.photoLayers?.filter((l) => isDrawnIn(mode, printLayerOf(l, "photo")));
  const qrLayers = params.qrLayers?.filter((l) => isDrawnIn(mode, printLayerOf(l, "qr")));
  const textLayers = params.textLayers.filter((l) => isDrawnIn(mode, printLayerOf(l, "text")));
  const lineLayers = (params.lineLayers ?? []).filter((l) =>
    isDrawnIn(mode, printLayerOf(l, "line")),
  );
  const { templateId, templateName } = params;
  const legacy = params.legacyAdjustments !== false;
  const boxes: LayerBox[] = [];

  // Template-specific behavior: detect Sertifikat Kompetensi UBIG (legacy layouts only)
  const isUbigTemplate =
    legacy &&
    (templateId === "fcfa7587-5c4e-4a6f-a4c7-04288c0e7031" ||
      (typeof templateName === "string" &&
        templateName.toLowerCase().includes("sertifikat kompetensi ubig")));

  const scaleFactor = finalWidth / STANDARD_CANVAS_WIDTH;

  type LayerToRender =
    | { type: "photo"; zIndex: number; data: RenderPhotoLayer }
    | { type: "text"; zIndex: number; data: RenderTextLayer }
    | { type: "qr"; zIndex: number; data: RenderQRLayer }
    | { type: "line"; zIndex: number; data: RenderLineLayer };

  const layersToRender: LayerToRender[] = [];

  photoLayers?.forEach((layer) => {
    layersToRender.push({ type: "photo", zIndex: layer.zIndex || 0, data: layer });
  });
  textLayers.forEach((layer) => {
    layersToRender.push({ type: "text", zIndex: 100, data: layer });
  });
  if (qrLayers && !options.skipQr) {
    qrLayers.forEach((layer) => {
      layersToRender.push({ type: "qr", zIndex: layer.zIndex || 50, data: layer });
    });
  }
  lineLayers.forEach((layer) => {
    layersToRender.push({ type: "line", zIndex: 90, data: layer });
  });

  layersToRender.sort((a, b) => a.zIndex - b.zIndex);

  for (const layerWrapper of layersToRender) {
    if (layerWrapper.type === "line") {
      drawLineLayer(ctx, layerWrapper.data, finalWidth, finalHeight, scaleFactor, options.ink);
    } else if (layerWrapper.type === "photo") {
      try {
        const box = await renderPhotoLayer(
          ctx,
          layerWrapper.data,
          finalWidth,
          finalHeight,
          scaleFactor,
        );
        boxes.push({
          id: layerWrapper.data.id,
          kind: "photo",
          ...box,
          rotation: layerWrapper.data.rotation,
        });
      } catch {
        // Failed to load photo
      }
    } else if (layerWrapper.type === "qr") {
      const rawQr = layerWrapper.data;
      const qrLayer =
        options.ink && !rawQr.keepColor ? { ...rawQr, foregroundColor: options.ink } : rawQr;
      try {
        const box = await renderQRLayer(ctx, qrLayer, finalWidth, finalHeight);
        boxes.push({ id: qrLayer.id, kind: "qr", ...box, rotation: qrLayer.rotation });
      } catch (error) {
        console.error("Failed to render QR code:", error);
      }
    } else {
      const box = drawTextLayer({
        ctx,
        source: layerWrapper.data,
        finalWidth,
        finalHeight,
        scaleFactor,
        isUbigTemplate,
        legacy,
        ink: options.ink,
      });
      if (box) boxes.push(box);
    }
  }

  return boxes;
}
