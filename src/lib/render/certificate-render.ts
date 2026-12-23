/**
 * Certificate Renderer Utility
 * Renders certificate template + text layers + QR codes to PNG DataURL
 * Reusable across Generate page and Quick Generate modal
 */

import { STANDARD_CANVAS_WIDTH, STANDARD_CANVAS_HEIGHT } from "@/lib/constants/canvas";
import { RichText, type TextTransform } from "@/types/rich-text";
import type { PrintLayer } from "@/types/template-layout";
import { isDrawnIn, printLayerOf, type RenderMode } from "./print-mode";
import { loadFontsForTextLayers } from "./utils/font-loader";
import {
  buildCanvasFont,
  FIT_FONT_SIZE_STEP,
  fitSingleLineText,
  isRecipientNameLayer,
  measureTextWithSpacing,
  MIN_FIT_FONT_SIZE,
} from "./utils/fit-text";
import { loadImage } from "./utils/image-loader";
import { drawWrappedText, drawRichText, type TextBlockBox } from "./utils/text-render";
import { renderPhotoLayer } from "./utils/photo-render";
import { renderQRLayer } from "./utils/qr-render";

export interface RenderTextLayer {
  id: string;
  text: string;
  x?: number;
  y?: number;
  xPercent?: number;
  yPercent?: number;
  fontSize: number;
  color: string;
  fontWeight?: string;
  fontFamily?: string;
  fontStyle?: "normal" | "italic" | "oblique" | "underline" | "line-through" | "overline";
  textTransform?: TextTransform;
  textAlign?: "left" | "center" | "right" | "justify";
  maxWidth?: number;
  lineHeight?: number;
  letterSpacing?: number; // Optional letterSpacing property
  /** One line always: text wider than `maxWidth` is set smaller instead of wrapping (e.g. long names). */
  shrinkToFit?: boolean;
  richText?: RichText; // Rich text with inline formatting
  hasInlineFormatting?: boolean; // Whether layer uses rich text
  /** Explicit offset in template pixels at the 1500px reference width (scaled with the canvas). */
  nudge?: { x: number; y: number };
  /** Printed on blank paper or already on it (see print-mode). */
  layer?: PrintLayer;
  /** Print version: keeps its own colour even when the template prints in black ink only. */
  keepColor?: boolean;
}

/**
 * Photo Layer for Rendering
 * Supports crop, mask, fitMode like Canva/Picsart
 */
export interface RenderPhotoLayer {
  id: string;
  type: "photo" | "logo" | "signature" | "decoration";
  src: string;

  // Position (percentage-based, fallback to absolute)
  x?: number;
  y?: number;
  xPercent?: number;
  yPercent?: number;

  // Size (percentage-based, fallback to absolute)
  width?: number;
  height?: number;
  widthPercent?: number;
  heightPercent?: number;

  // Layer order
  zIndex: number;

  // Fit mode
  fitMode: "contain" | "cover" | "fill" | "none";

  // Crop (optional)
  crop?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };

  // Mask (optional)
  mask?: {
    type: "none" | "circle" | "ellipse" | "roundedRect" | "polygon";
    borderRadius?: number;
    points?: { x: number; y: number }[];
  };

  // Visual effects
  opacity: number;
  rotation: number;

  /** Printed on blank paper or already on it (see print-mode). */
  layer?: PrintLayer;
}

/**
 * QR Code Layer for Rendering
 */
export interface RenderQRLayer {
  id: string;
  type: "qr_code";
  qrData: string; // Data to encode (URL placeholder will be replaced)

  // Position (percentage-based, fallback to absolute)
  x?: number;
  y?: number;
  xPercent?: number;
  yPercent?: number;

  // Size (percentage-based, fallback to absolute)
  width?: number;
  height?: number;
  widthPercent?: number;
  heightPercent?: number;

  // Layer order
  zIndex: number;

  // QR Code appearance
  foregroundColor?: string;
  backgroundColor?: string;
  errorCorrectionLevel?: "L" | "M" | "Q" | "H";
  margin?: number;

  // Visual effects
  opacity: number;
  rotation: number;

  /** Printed on blank paper or already on it (see print-mode). */
  layer?: PrintLayer;
  /** Print version: keeps its own colour even when the template prints in black ink only. */
  keepColor?: boolean;
}

/** A straight horizontal rule; see LineLayerConfig. */
export interface RenderLineLayer {
  id: string;
  xPercent: number;
  yPercent: number;
  widthPercent: number;
  /** Vertical rule of this length (0-1 of the height); x is then the centre of the stroke. */
  heightPercent?: number;
  /** Pixels at the 1500px reference width. */
  thickness: number;
  color: string;
  layer?: PrintLayer;
  /** Print version: keeps its own colour even when the template prints in black ink only. */
  keepColor?: boolean;
}

export interface RenderCertificateParams {
  templateImageUrl: string;
  textLayers: RenderTextLayer[];
  photoLayers?: RenderPhotoLayer[]; // Optional: Photo/image layers
  qrLayers?: RenderQRLayer[]; // Optional: QR code layers
  lineLayers?: RenderLineLayer[];
  width?: number; // Optional: If not provided, use template's natural width
  height?: number; // Optional: If not provided, use template's natural height
  templateId?: string; // Optional: Template identifier (for per-template tweaks)
  templateName?: string; // Optional: Template name (for per-template tweaks)
  /**
   * Layouts before version 1.1 rely on built-in nudges (UBIG-only offsets and per-font-size Y
   * shifts). Set to false for layouts that carry explicit `nudge` values instead. Default: true.
   */
  legacyAdjustments?: boolean;
}

/** Measured box of a drawn layer, in canvas pixels. Used for hit-testing and overflow checks. */
export interface LayerBox {
  id: string;
  kind: "text" | "photo" | "qr";
  x: number;
  y: number;
  width: number;
  height: number;
  /** Degrees, photo and QR layers only. */
  rotation?: number;
  /** Text wider than the layer's max width (names are allowed to overflow by design). */
  overflow?: boolean;
  /** True when a single-line fitted text hit the minimum font size and was truncated with ellipsis. */
  truncated?: boolean;
}

export interface RenderedCertificate {
  canvas: HTMLCanvasElement;
  boxes: LayerBox[];
}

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
  // Font rendering differences between CSS and Canvas can cause positioning issues
  await loadFontsForTextLayers(params.textLayers);

  // Load template image
  const img = await loadImage(params.templateImageUrl);

  // DYNAMIC CANVAS SIZE (like Canva/Affinity):
  // Use template's NATURAL dimensions if not explicitly provided
  // This ensures output matches template resolution exactly (no scaling/distortion)
  const finalWidth = params.width ?? img.naturalWidth;
  const finalHeight = params.height ?? img.naturalHeight;

  // Create offscreen canvas at FINAL dimensions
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

  // ===== LAYER RENDERING SYSTEM =====
  // Professional layer-based rendering like Canva/Picsart
  // Layers are rendered in order of zIndex (lowest to highest)
  // Default zIndex: photo layers = 50, text layers = 100

  // Calculate scaleFactor once (used by both photo and text layers)
  const scaleFactor = finalWidth / STANDARD_CANVAS_WIDTH;

  // Prepare all layers with zIndex for sorting
  interface LayerToRender {
    type: "photo" | "text" | "qr" | "line";
    zIndex: number;
    data: RenderPhotoLayer | RenderTextLayer | RenderQRLayer | RenderLineLayer;
  }

  const layersToRender: LayerToRender[] = [];

  // Add photo layers
  if (photoLayers && photoLayers.length > 0) {
    photoLayers.forEach((layer) => {
      layersToRender.push({
        type: "photo",
        zIndex: layer.zIndex || 0,
        data: layer,
      });
    });
  }

  // Add text layers (default zIndex = 100 to appear above photos)
  textLayers.forEach((layer) => {
    layersToRender.push({
      type: "text",
      zIndex: 100, // Text layers default to top
      data: layer,
    });
  });

  // Add QR code layers
  if (qrLayers && qrLayers.length > 0 && !options.skipQr) {
    qrLayers.forEach((layer) => {
      layersToRender.push({
        type: "qr",
        zIndex: layer.zIndex || 50,
        data: layer,
      });
    });
  }

  // Lines sit above photos and below text.
  lineLayers.forEach((layer) => {
    layersToRender.push({ type: "line", zIndex: 90, data: layer });
  });

  // Sort layers by zIndex (ascending)
  layersToRender.sort((a, b) => a.zIndex - b.zIndex);

  // Render all layers in order
  for (const layerWrapper of layersToRender) {
    if (layerWrapper.type === "line") {
      const line = layerWrapper.data as RenderLineLayer;
      const thickness = Math.max(0.5, line.thickness * scaleFactor);
      ctx.fillStyle = (!line.keepColor && options.ink) || line.color || "#000000";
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
    } else if (layerWrapper.type === "photo") {
      // ===== RENDER PHOTO LAYER =====
      const photoLayer = layerWrapper.data as RenderPhotoLayer;
      try {
        const box = await renderPhotoLayer(ctx, photoLayer, finalWidth, finalHeight, scaleFactor);
        boxes.push({ id: photoLayer.id, kind: "photo", ...box, rotation: photoLayer.rotation });
      } catch {
        // Failed to load photo
      }
    } else if (layerWrapper.type === "qr") {
      // ===== RENDER QR CODE LAYER =====
      const rawQr = layerWrapper.data as RenderQRLayer;
      const qrLayer =
        options.ink && !rawQr.keepColor ? { ...rawQr, foregroundColor: options.ink } : rawQr;
      try {
        const box = await renderQRLayer(ctx, qrLayer, finalWidth, finalHeight);
        boxes.push({ id: qrLayer.id, kind: "qr", ...box, rotation: qrLayer.rotation });
      } catch (error) {
        console.error("Failed to render QR code:", error);
        // Continue with other layers even if QR fails
      }
    } else {
      // ===== RENDER TEXT LAYER =====
      const source = layerWrapper.data as RenderTextLayer;
      // Single-ink printing: the layer and its inline runs take the ink, unless it keeps its colour.
      const layer: RenderTextLayer =
        options.ink && !source.keepColor
          ? {
              ...source,
              color: options.ink,
              richText: source.richText?.map((span) => ({ ...span, color: undefined })),
            }
          : source;

      // Skip empty text
      if (!layer.text) {
        continue;
      }

      // ✅ CRITICAL FIX: Always use percentage-based positioning for resolution independence
      // This ensures preview and generate match exactly, even when template resolution changes
      // Calculate xPercent/yPercent from absolute x/y if not available (backward compatibility)
      const xPercent =
        layer.xPercent !== undefined && layer.xPercent !== null
          ? layer.xPercent
          : (layer.x || 0) / STANDARD_CANVAS_WIDTH;
      const yPercent =
        layer.yPercent !== undefined && layer.yPercent !== null
          ? layer.yPercent
          : (layer.y || 0) / STANDARD_CANVAS_HEIGHT;

      // Apply percentage to actual template dimensions (resolution-independent)
      let x = Math.round(xPercent * finalWidth);
      let y = Math.round(yPercent * finalHeight);

      // UBIG-only: global vertical micro-adjustment for all text layers
      if (isUbigTemplate) {
        y += 8;
      }

      // UBIG-specific fine-tuning for the `date_new` layer with font size ~19px.
      // The user observed a slight 1px left and 2px down shift in the generated
      // certificate compared to the visual template. To correct this, we apply
      // a precise canvas-only offset here so preview layout remains unchanged.
      if (isUbigTemplate && layer.id === "date_new") {
        x += 4.7; // shift 4.7px to the right (fine-tuned, 0.3px left from original)
        y -= 2; // shift 2px up
      }

      // SMART LAYER DETECTION & Y-AXIS ADJUSTMENT
      // Note: isScoreLayer function defined but not currently used in this context
      // Keeping for potential future Y-axis adjustments

      // Y-adjustment is now applied directly in drawWrappedText() function
      // No adjustment needed here - pure percentage positioning

      // Explicit per-layer offset (layouts that no longer rely on the built-in nudges)
      if (layer.nudge) {
        x += layer.nudge.x * scaleFactor;
        y += layer.nudge.y * scaleFactor;
      }

      // Scale maxWidth based on template resolution
      const baseMaxWidth = layer.maxWidth || 300;
      const scaledMaxWidth = Math.round(baseMaxWidth * scaleFactor);

      // Determine alignment
      const isCertificateLayer = layer.id === "certificate_no" || layer.id === "issue_date";
      const align = isCertificateLayer
        ? "left" // certificate_no/issue_date always left
        : layer.textAlign || "center"; // Other layers: use setting or default center

      // Scale fontSize based on template resolution
      const fontWeight = layer.fontWeight || "normal";
      const baseFontSize = Math.max(1, layer.fontSize || 16);
      const scaledFontSizeBase = baseFontSize * scaleFactor;

      // Legacy layouts were tuned with whole-pixel sizes; newer ones keep the exact size, so a size
      // given in points (e.g. from a Word draft) prints at that size.
      let scaledFontSize = legacy ? Math.round(scaledFontSizeBase) : scaledFontSizeBase;

      // UBIG-only: fine-tune font size for `date_new` so generated output
      // matches the configure preview. We use a 0.5px step (slightly smaller
      // than the previous +1px) by adding 0.5 before rounding.
      if (isUbigTemplate && layer.id === "date_new") {
        scaledFontSize = scaledFontSizeBase + 0.5;
      }
      const fontFamily = layer.fontFamily || "Arial";

      // Handle fontStyle: italic/oblique for CSS fontStyle, underline/line-through for textDecoration
      const style = layer.fontStyle || "normal";
      const isDecoration =
        style === "underline" || style === "line-through" || style === "overline";
      const fontStyle = isDecoration ? "normal" : style; // italic/oblique/normal

      const scaledLetterSpacing = (layer.letterSpacing || 0) * scaleFactor;
      const shouldFitSingleLine =
        Boolean(layer.shrinkToFit ?? isRecipientNameLayer({ id: layer.id })) &&
        !(layer.richText && layer.hasInlineFormatting) &&
        scaledMaxWidth > 0;

      let renderText = layer.text;
      let truncated = false;
      ctx.font = buildCanvasFont(fontStyle, fontWeight, scaledFontSize, fontFamily);

      if (shouldFitSingleLine) {
        const fitted = fitSingleLineText({
          text: layer.text,
          maxWidth: scaledMaxWidth,
          initialFontSize: scaledFontSize,
          minFontSize: MIN_FIT_FONT_SIZE * scaleFactor,
          step: FIT_FONT_SIZE_STEP * scaleFactor,
          measureWidth: (candidate, size) =>
            measureTextWithSpacing(
              ctx,
              candidate,
              buildCanvasFont(fontStyle, fontWeight, size, fontFamily),
              scaledLetterSpacing,
            ),
        });
        scaledFontSize = fitted.fontSize;
        renderText = fitted.text;
        truncated = fitted.truncated;
        ctx.font = buildCanvasFont(fontStyle, fontWeight, scaledFontSize, fontFamily);
      }

      // Process critical layers
      if (layer.id === "name" || layer.id === "certificate_no" || layer.id === "issue_date") {
        const renderData = {
          layerId: layer.id,
          xPercent: layer.xPercent,
          yPercent: layer.yPercent,
          xPos: x,
          yPos: y,
          fontSize: baseFontSize,
          scaleFactor,
          scaledFontSize,
          scaledMaxWidth,
          textAlign: align,
        };
        void renderData;
      }

      // Set color and baseline
      ctx.fillStyle = layer.color || "#000000";
      ctx.textBaseline = "top";

      // Render text (rich text or regular)
      let textBox: TextBlockBox;
      if (layer.richText && layer.hasInlineFormatting) {
        // CRITICAL: Pass scaleFactor so span fontSizes can be scaled correctly
        // CRITICAL FIX: Pass layer's fontStyle so spans without their own fontStyle inherit from layer
        textBox = drawRichText(
          ctx,
          layer.richText,
          x,
          y,
          scaledMaxWidth,
          scaledFontSize,
          layer.lineHeight || 1.2,
          align,
          scaleFactor,
          layer.id, // Pass layer ID for Y-adjustment
          isDecoration ? style : undefined, // Pass decoration style
          isUbigTemplate,
          scaledLetterSpacing,
          layer.fontStyle || "normal",
          fontWeight, // Pass layer's
          legacy,
        );
      } else {
        textBox = drawWrappedText(
          ctx,
          renderText,
          x,
          y,
          scaledMaxWidth,
          scaledFontSize,
          layer.lineHeight || 1.2,
          align,
          layer.id,
          isDecoration ? style : undefined, // Pass decoration style
          isUbigTemplate,
          scaledLetterSpacing,
          scaleFactor,
          legacy,
          shouldFitSingleLine,
        );
      }
      boxes.push({
        id: layer.id,
        kind: "text",
        ...textBox,
        overflow: textBox.width > scaledMaxWidth + 1,
        truncated,
      });
    }
  }

  return boxes;
}
