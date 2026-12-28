import type { RichText, TextTransform } from "@/types/rich-text";
import type { PrintLayer } from "@/types/template-layout";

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
