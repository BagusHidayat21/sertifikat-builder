/**
 * Two versions of one certificate from one layout: `full` (the design plus every layer, for the
 * check page and downloads) and `print` (only what the printer adds on pre-printed blank paper).
 * Both are drawn by the same renderer at the same positions; this module only decides what is left
 * out and how the page is set up. Pure: no DOM, no I/O.
 */

import type {
  PageSize,
  PrintLayer,
  PrintSettings,
  TemplateLayoutConfig,
} from "@/types/template-layout";

export type RenderMode = "full" | "print";

export type LayerKind = "text" | "qr" | "line" | "photo";

/** A4, the paper every template so far is printed on. */
export const A4: PageSize = { widthMm: 297, heightMm: 210 };

export const MM_PER_INCH = 25.4;
export const PT_PER_INCH = 72;
export const mmToPt = (mm: number) => (mm / MM_PER_INCH) * PT_PER_INCH;

/**
 * Where a layer sits when it carries no choice: text, QR codes and lines change per certificate or
 * are printed with them; logos, decorations and digital signatures belong to the web/full version
 * (left blank on pre-printed paper for wet-ink signing).
 */
export function defaultPrintLayer(
  kind: LayerKind,
  photoType?: "photo" | "logo" | "signature" | "decoration",
): PrintLayer {
  if (
    kind === "photo" &&
    (photoType === "logo" || photoType === "decoration" || photoType === "signature")
  ) {
    return "preprinted";
  }
  return "overlay";
}

export function printLayerOf(
  layer: { layer?: PrintLayer; type?: string },
  kind: LayerKind,
): PrintLayer {
  if (layer.layer === "preprinted" || layer.layer === "overlay") return layer.layer;
  const photoType =
    kind === "photo" ? (layer.type as "photo" | "logo" | "signature" | "decoration") : undefined;
  return defaultPrintLayer(kind, photoType);
}

const PLACEHOLDER_RE = /\{([a-zA-Z0-9_]+)\}/g;
const DYNAMIC_FIELD_IDS = new Set([
  "name",
  "nama",
  "nama_peserta",
  "certificate_no",
  "issue_date",
  "expired_date",
  "score_date",
  "expiry_date",
  "description",
]);

/** Distinct `{variable}` names referenced by a text layer's defaultText or richText spans. */
export function extractDynamicPlaceholders(layer: {
  defaultText?: string;
  richText?: Array<{ text: string }>;
}): string[] {
  const found = new Set<string>();
  const scan = (value?: string) => {
    if (!value || !value.includes("{")) return;
    for (const match of value.matchAll(PLACEHOLDER_RE)) {
      if (match[1]) found.add(match[1]);
    }
  };
  scan(layer.defaultText);
  if (layer.richText) {
    for (const span of layer.richText) scan(span.text);
  }
  return [...found];
}

/**
 * True when a text layer's content varies per certificate (either via `{variable}` placeholders
 * or because it is a dynamic field without fixed default text). Such layers cannot physically
 * exist on pre-printed blank paper and must always be printed as `"overlay"`.
 */
export function hasDynamicTextContent(layer: {
  id?: string;
  defaultText?: string;
  richText?: Array<{ text: string }>;
  useDefaultText?: boolean;
}): boolean {
  if (extractDynamicPlaceholders(layer).length > 0) return true;
  if (layer.id && DYNAMIC_FIELD_IDS.has(layer.id.trim().toLowerCase()) && !layer.useDefaultText) {
    return true;
  }
  return false;
}

/** Whether a layer is drawn in a mode: the full version draws everything. */
export function isDrawnIn(mode: RenderMode, layer: PrintLayer): boolean {
  return mode === "full" || layer === "overlay";
}

export interface ResolvedPrintSettings {
  forceMonochrome: boolean;
  offsetXMm: number;
  offsetYMm: number;
  background: { certificate: PrintLayer; score: PrintLayer };
}

/** Largest calibration offset accepted: a printer that is further off needs fixing, not this. */
export const MAX_PRINT_OFFSET_MM = 20;

function offset(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(-MAX_PRINT_OFFSET_MM, Math.min(MAX_PRINT_OFFSET_MM, n));
}

/** The layout's print settings with every default filled in. */
export function resolvePrintSettings(settings: PrintSettings | undefined): ResolvedPrintSettings {
  return {
    forceMonochrome: settings?.forceMonochrome !== false,
    offsetXMm: offset(settings?.offsetXMm),
    offsetYMm: offset(settings?.offsetYMm),
    background: {
      certificate: settings?.background?.certificate === "overlay" ? "overlay" : "preprinted",
      score: settings?.background?.score === "overlay" ? "overlay" : "preprinted",
    },
  };
}

/**
 * The paper size of a template: the layout's own, else A4 turned like the image. Both modes use
 * the same size, so a position in the layout is the same millimetre on paper in either.
 */
export function pageSizeOf(
  layout: Pick<TemplateLayoutConfig, "page"> | null | undefined,
  imageWidth: number,
  imageHeight: number,
): PageSize {
  const page = layout?.page;
  if (page && page.widthMm > 0 && page.heightMm > 0) return page;
  return imageWidth >= imageHeight ? A4 : { widthMm: A4.heightMm, heightMm: A4.widthMm };
}

/** Points per template pixel on each axis, with the page height for PDF's upward y axis. */
export interface PageGeometry {
  sx: number;
  sy: number;
  pageW: number;
  pageH: number;
}

export function pageGeometry(
  page: PageSize,
  imageWidth: number,
  imageHeight: number,
): PageGeometry {
  const pageW = mmToPt(page.widthMm);
  const pageH = mmToPt(page.heightMm);
  return { sx: pageW / imageWidth, sy: pageH / imageHeight, pageW, pageH };
}

/** Only owners and managers of an organization may download the print version. */
export function canDownloadPrint(role: string | null | undefined): boolean {
  return role === "owner" || role === "manager";
}
