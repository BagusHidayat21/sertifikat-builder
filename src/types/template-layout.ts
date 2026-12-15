import { RichText, type TextTransform } from "./rich-text";
export type { TextTransform };

/**
 * Where a layer ends up when certificates are printed on pre-printed blank paper ("blanko"):
 * `preprinted` is already on the paper (drawn only in the full version), `overlay` is printed by
 * the printer (drawn in both). Missing means the default for the kind of layer (see print-mode).
 */
export type PrintLayer = "preprinted" | "overlay";

/**
 * When a layer is drawn, by the values of a certificate: every `filled` value has text and every
 * `empty` value has none (computed values count). E.g. the lines of table row 4 show when
 * `materi_4` is filled; the total row sits under the last filled row (`materi_4` filled,
 * `materi_5` empty). Missing means always.
 */
export interface ShowWhen {
  filled?: string[];
  empty?: string[];
}

export interface TextLayerConfig {
  id: string;
  x: number;
  y: number;
  xPercent: number;
  yPercent: number;
  fontSize: number;
  fontSizePercent?: number;
  color: string;
  fontWeight: string;
  fontFamily: string;
  textAlign?: "left" | "center" | "right" | "justify";
  defaultText?: string;
  useDefaultText?: boolean;
  maxWidth?: number;
  lineHeight?: number;
  visible?: boolean;
  richText?: RichText;
  hasInlineFormatting?: boolean;

  // Extended styling properties
  fontStyle?: "normal" | "italic" | "oblique" | "underline" | "line-through" | "overline";
  textDecoration?: "none" | "underline" | "line-through" | "overline";
  textTransform?: TextTransform;
  textShadow?: string;
  letterSpacing?: number; // Letter spacing in pixels (positive = lebih renggang, negative = lebih rapat)
  /** One line always: text wider than `maxWidth` is set smaller instead of wrapping (e.g. long names). */
  shrinkToFit?: boolean;
  /** Drawn only for certificates whose values match (see ShowWhen). */
  showWhen?: ShowWhen;
  /** The value may be left empty when issuing (nothing is printed then), e.g. table rows 2-8. */
  optional?: boolean;

  /**
   * Explicit offset in template pixels at the 1500px reference width (scaled with the canvas).
   * Layouts at version 1.1+ use it instead of the renderer's built-in vertical nudges.
   */
  nudge?: { x: number; y: number };

  /** Printed on blank paper or already on it (default: printed). */
  layer?: PrintLayer;
  /** Print version: keeps its own colour even when the template prints in black ink only. */
  keepColor?: boolean;

  // UI state (not persisted to database)
  isDragging?: boolean; // Temporary state during drag operations
}
export interface PhotoLayerConfig {
  id: string;
  type: "photo" | "logo" | "signature" | "decoration";

  // Source
  src: string; // Supabase Storage URL

  // Position (percentage-based 0-1)
  x: number; // Absolute pixel (fallback)
  y: number;
  xPercent: number; // Primary: 0-1 (percentage of canvas width)
  yPercent: number; // Primary: 0-1 (percentage of canvas height)

  // Size (percentage-based 0-1)
  width: number; // Absolute pixel (fallback)
  height: number;
  widthPercent: number; // Primary: 0-1 (percentage of canvas width)
  heightPercent: number; // Primary: 0-1 (percentage of canvas height)

  zIndex: number; // Higher = on top (text layers typically 100+)
  fitMode: "contain" | "cover" | "fill" | "none";
  crop?: {
    x: number;
    y: number;
    width: number;
    height: number; // Height (0-1)
  };

  // Mask (shape to clip image)
  mask?: {
    type: "none" | "circle" | "ellipse" | "roundedRect" | "polygon";
    borderRadius?: number; // For roundedRect (pixels)
    points?: { x: number; y: number }[]; // For polygon (percentage)
  };

  // Visual effects
  opacity: number; // 0-1
  rotation: number; // Degrees (-180 to +180)

  // Aspect ratio lock (for resize)
  maintainAspectRatio: boolean;

  // Original dimensions (for reference)
  originalWidth?: number;
  originalHeight?: number;

  storagePath?: string; // Supabase Storage path

  /** Show or hide this photo/signature layer in the template (default: true). */
  visible?: boolean;

  /** Printed on blank paper or already on it (default: logos and decorations are on it). */
  layer?: PrintLayer;
}
export interface QRCodeLayerConfig {
  id: string;
  type: "qr_code";

  // QR Code specific
  qrData: string; // Data to encode (URL, text, etc.) - use {{CERTIFICATE_URL}} as placeholder
  errorCorrectionLevel?: "L" | "M" | "Q" | "H"; // Error correction: L=7%, M=15%, Q=25%, H=30%

  // Position (percentage-based 0-1)
  x: number; // Absolute pixel (fallback)
  y: number;
  xPercent: number; // Primary: 0-1 (percentage of canvas width)
  yPercent: number; // Primary: 0-1 (percentage of canvas height)

  // Size (percentage-based 0-1)
  width: number; // Absolute pixel (fallback)
  height: number;
  widthPercent: number;
  heightPercent: number;

  // QR Code appearance
  foregroundColor?: string;
  backgroundColor?: string;

  // Layer order
  zIndex: number;

  // Visual effects
  opacity: number;
  rotation: number;

  // Aspect ratio lock (always true for QR codes)
  maintainAspectRatio: boolean;

  margin?: number;

  visible?: boolean;

  /** Printed on blank paper or already on it (default: printed). */
  layer?: PrintLayer;
  /** Print version: keeps its own colour even when the template prints in black ink only. */
  keepColor?: boolean;
}

/**
 * A straight rule (the line under a name, a signature line, the lines of a table). Positions are
 * fractions of the template image; the thickness is in pixels at the 1500px reference width, like
 * font sizes. Horizontal by default; with `heightPercent` it is vertical.
 */
export interface LineLayerConfig {
  id: string;
  /** Horizontal: left end. Vertical: centre of the stroke. 0-1 of the width. */
  xPercent: number;
  /** Horizontal: centre of the stroke. Vertical: top end. 0-1 of the height. */
  yPercent: number;
  /** Horizontal length, 0-1 of the width (ignored when vertical). */
  widthPercent: number;
  /** Vertical length, 0-1 of the height: makes the rule vertical. */
  heightPercent?: number;
  thickness: number;
  color: string;
  visible?: boolean;
  /** Drawn only for certificates whose values match (see ShowWhen). */
  showWhen?: ShowWhen;
  /** Printed on blank paper or already on it (default: printed). */
  layer?: PrintLayer;
  /** Print version: keeps its own colour even when the template prints in black ink only. */
  keepColor?: boolean;
}

/**
 * Legacy support - will be migrated to PhotoLayerConfig
 * @deprecated Use PhotoLayerConfig instead
 */
export interface OverlayImageConfig {
  id: string;
  url: string;
  x: number;
  y: number;
  width: number;
  height: number;
  aspectRatio: number;
}

export interface ScoreFontSettings {
  fontSize: number;
  fontFamily: string;
  color: string;
  fontWeight: string;
  nilai: FontSetting;
  aspekTeknis: FontSetting;
  additionalInfo: FontSetting;
  date: FontSetting;
  issueDate: FontSetting;
}

export interface FontSetting {
  fontSize: number;
  fontFamily: string;
  color: string;
  fontWeight: string;
}

export interface CertificateModeConfig {
  textLayers: TextLayerConfig[];
  photoLayers?: PhotoLayerConfig[]; // New: Professional photo layer system
  qrLayers?: QRCodeLayerConfig[]; // QR Code layers
  lineLayers?: LineLayerConfig[];
  overlayImages?: OverlayImageConfig[]; // Legacy support
}

export interface ScoreModeConfig {
  textLayers: TextLayerConfig[];
  photoLayers?: PhotoLayerConfig[]; // New: Professional photo layer system
  qrLayers?: QRCodeLayerConfig[]; // QR Code layers
  lineLayers?: LineLayerConfig[];
  overlayImages?: OverlayImageConfig[]; // Legacy support
  fontSettings?: ScoreFontSettings;
}

export interface CanvasConfig {
  width: number;
  height: number;
}
/**
 * Automatic numbering for certificates generated from a template.
 *
 * Patterns may contain: {SEQ} or {SEQ:n} (sequence, zero-padded to n digits), {RAND} or {RAND:n}
 * (unpredictable code, default 10 symbols; meant for `checkNumber`), {YYYY}, {YY}, {MM}, {DD}
 * (taken from the certificate's issue date). Example: "SERKOM/UBIG/JC/{SEQ:3}/{YYYY}".
 * The sequence comes from the database function `next_certificate_seq` (atomic, no duplicates).
 */
export interface NumberingConfig {
  /** Counter name. May use date tokens, e.g. "ubig-pkl-{YY}{MM}{DD}" for a counter that restarts daily. */
  sequenceKey: string;
  /** Pattern for `certificate_no`. */
  certificateNo: string;
  /**
   * Pattern for the verification code (`check_number`) used in /cek/<code> and the QR code.
   * Prefer "{RAND:10}": a sequential code ("{SEQ:3}") lets anyone open the next certificate by guessing.
   */
  checkNumber?: string;
  /** Extra numbered values exposed as variables, e.g. { registration_no: "REG-UBIG/{YYYY}/{SEQ:3}" }. */
  variables?: Record<string, string>;
}

/**
 * A value worked out from other values, so nobody types it: the mean of some ids (numbers only,
 * empty ones skipped), or the predicate (SANGAT BAIK / BAIK / KURANG BAIK) of another value.
 * Kept in `computed` by id; a value given in the Excel file or the form still wins.
 */
export type ComputedValue =
  | { average: string[]; decimals?: number }
  | { predicate: string }
  /** Whole months from a start date to an end date, by id (`issue_date` is the issue date). */
  | { months: [start: string, end: string] }
  /** Sum of the numbers given (empty ones skipped), e.g. hours per topic; whole when it is whole. */
  | { sum: string[]; decimals?: number }
  /** A value in capitals (e.g. an activity name in a title). */
  | { upper: string };

/**
 * Vector background for PDF output: one page of a PDF (e.g. the Word design exported without the
 * variable text). It must have the same aspect ratio as the side's PNG template image, which keeps
 * driving the editor and the PNG output.
 */
export interface PdfBackgroundRef {
  url: string;
  /** 0-based page index inside the PDF. */
  page: number;
}

/** The paper a certificate is printed on, in millimetres (e.g. A4 landscape: 297 × 210). */
export interface PageSize {
  widthMm: number;
  heightMm: number;
}

/** Printing on pre-printed blank paper ("blanko"): only the overlay layers are printed. */
export interface PrintSettings {
  /** Print every text, line and QR code in black (default false). */
  forceMonochrome?: boolean;
  /** Printer calibration, in millimetres, applied to the print version only (+ = right / down). */
  offsetXMm?: number;
  offsetYMm?: number;
  /**
   * Whether each side's template image is on the paper already. Default: preprinted. A plain
   * back page whose tables live in the image is `overlay`, so it is printed whole.
   */
  background?: { certificate?: PrintLayer; score?: PrintLayer };
}

export interface TemplateLayoutConfig {
  // Certificate mode layout (required)
  certificate?: CertificateModeConfig;

  // Score mode layout (optional, for dual templates)
  score?: ScoreModeConfig;

  // Canvas configuration
  canvas: CanvasConfig;

  // Automatic certificate numbering (optional; without it the app uses YYMMDD + 3 digits)
  numbering?: NumberingConfig;

  // Validity the issue page starts on: "none" (never expires) or a number of years. Default "3".
  defaultValidity?: "none" | "1" | "2" | "3" | "5";

  // Id of a date variable the issue date follows (an internship certificate is dated the day the
  // internship ended). The issue page then asks for that date only, never for an issue date.
  issueDateFrom?: string;

  // Ids of `{variables}` that are dates: asked with a date picker, printed in the date format.
  dateVariables?: string[];

  // Values worked out from other values (average score, predicate), by id (optional).
  computed?: Record<string, ComputedValue>;

  // Vector PDF backgrounds (optional). With them, generation also stores a sharp PDF (certificates.pdf_url).
  pdfBackground?: { certificate?: PdfBackgroundRef; score?: PdfBackgroundRef };

  // Physical page size of PDFs (optional; default A4 in the image's orientation).
  page?: PageSize;

  // Printing on pre-printed blank paper (optional).
  print?: PrintSettings;

  // Metadata
  version: string; // "1.0" (renderer applies built-in nudges) or "1.1" (explicit `nudge` values)
  lastSavedAt: string; // ISO timestamp
}

/**
 * Layouts older than 1.1 depend on adjustments hard-coded in the renderer (UBIG-only offsets and
 * per-font-size vertical shifts). From 1.1 on, those live in each layer's `nudge`.
 */
export function usesLegacyAdjustments(layout: { version?: string } | null | undefined): boolean {
  const [major = 1, minor = 0] = (layout?.version ?? "1.0")
    .split(".")
    .map((part) => Number.parseInt(part, 10) || 0);
  return major < 1 || (major === 1 && minor < 1);
}

export interface LayoutValidationResult {
  isValid: boolean;
  missingFields: string[];
  errors: string[];
}

export const REQUIRED_CERTIFICATE_FIELDS = ["name", "certificate_no", "issue_date"] as const;

export const REQUIRED_SCORE_FIELDS = REQUIRED_CERTIFICATE_FIELDS;

export const OPTIONAL_CERTIFICATE_FIELDS = ["description", "expired_date", "category"] as const;
