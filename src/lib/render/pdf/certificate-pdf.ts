/**
 * Vector PDF output for certificates.
 *
 * Each page = a vector PDF background (e.g. the Word design without the variable text) plus the
 * certificate's text, drawn with embedded fonts, and QR codes drawn as vector shapes. Text stays
 * sharp at any zoom and can be selected. Layout comes from the PNG renderer (see recording-context).
 *
 * The same function makes the print version for pre-printed blank paper (`mode: "print"`): the page
 * size and every position are identical, only the paper's own design (background and preprinted
 * layers) is left out, the ink can be forced to black and the printer's offset is applied.
 */

import fontkit from "@pdf-lib/fontkit";
import QRCode from "qrcode";
import {
  PDFArray,
  PDFDocument,
  type PDFEmbeddedPage,
  type PDFHexString,
  type PDFImage,
  PDFNumber,
  PDFOperator,
  PDFOperatorNames,
  type PDFPage,
  beginText,
  endText,
  moveText,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  type RGB,
  StandardFonts,
  rotateDegrees,
  setCharacterSpacing,
  setFillingRgbColor,
  setFontAndSize,
  translate,
} from "pdf-lib";
import type { PageSize, PdfBackgroundRef, PrintLayer } from "@/types/template-layout";
import {
  drawCertificateLayers,
  type RenderCertificateParams,
  type RenderQRLayer,
} from "../certificate-render";
import {
  isDrawnIn,
  mmToPt,
  pageGeometry,
  pageSizeOf,
  printLayerOf,
  type RenderMode,
  type ResolvedPrintSettings,
  resolvePrintSettings,
} from "../print-mode";
import { loadFontsForTextLayers } from "../utils/font-loader";
import { loadImage } from "../utils/image-loader";
import { resolveQRBox } from "../utils/qr-render";
import { createRecordingContext, type RecordedRect, type RecordedText } from "./recording-context";
import { createFontCache, parseCanvasFont, resolveFontFile, type PdfFont } from "./pdf-fonts";

export interface CertificatePdfPage extends RenderCertificateParams {
  /** Vector background; null draws the template image itself. */
  background: PdfBackgroundRef | null;
  /** Paper size; default: the vector background's size, else A4 turned like the image. */
  page?: PageSize;
  /** Whether the background is on pre-printed paper (default) or printed with the layers. */
  backgroundLayer?: PrintLayer;
  /** Print version: this page's template settings (else the job's `print`). */
  print?: ResolvedPrintSettings;
}

export interface CertificatePdfOptions {
  /** `full` (default) or `print`: only what the printer adds on pre-printed paper. */
  mode?: RenderMode;
  /** Print version only: black ink and the printer's offset (see print-mode). */
  print?: ResolvedPrintSettings;
  /** Print version only: crosshairs in the corners and millimetre rulers on the edges. */
  calibration?: boolean;
  /** Called after each page, for long print jobs. */
  onProgress?: (done: number, total: number) => void;
}

/** Scale from template pixels to PDF points, plus page height for the flipped y axis. */
interface PageGeometry {
  sx: number;
  sy: number;
  pageH: number;
}

const BLACK = "#000000";

// Text drawn by the browser is supersampled this much when it has to fall back to an image.
const RASTER_SCALE = 4;

// Yield periodically so large print jobs (hundreds/thousands of pages) keep progress painting.
const YIELD_EVERY_PAGES = 5;

interface PdfJobResources {
  getFont: (url: string) => Promise<PdfFont>;
  getImage: (url: string) => Promise<HTMLImageElement>;
  getBackgroundPage: (
    ref: PdfBackgroundRef,
  ) => Promise<{ page: PDFPage; box: { x: number; y: number; width: number; height: number } }>;
  getEmbeddedBackground: (ref: PdfBackgroundRef) => Promise<PDFEmbeddedPage>;
  getEmbeddedJpg: (
    url: string,
    img: HTMLImageElement,
    width: number,
    height: number,
  ) => Promise<PDFImage>;
  ensureFontsLoaded: (textLayers: CertificatePdfPage["textLayers"]) => Promise<void>;
  scratchCanvas: HTMLCanvasElement;
  scratchCtx: CanvasRenderingContext2D;
  measureCtx: CanvasRenderingContext2D;
  dispose: () => void;
}

function fontSpecKeys(textLayers: CertificatePdfPage["textLayers"]): string[] {
  const keys: string[] = [];
  for (const layer of textLayers) {
    keys.push(
      `${layer.fontStyle ?? "normal"}|${layer.fontWeight ?? "normal"}|${layer.fontSize ?? 16}|${layer.fontFamily ?? "Arial"}`,
    );
    for (const span of layer.richText ?? []) {
      keys.push(
        `${span.fontStyle ?? "normal"}|${span.fontWeight ?? layer.fontWeight ?? "normal"}|${span.fontSize ?? layer.fontSize ?? 16}|${span.fontFamily ?? "Arial"}`,
      );
    }
  }
  return keys;
}

function createJobResources(doc: PDFDocument): PdfJobResources {
  const getFont = createFontCache(doc);
  const images = new Map<string, Promise<HTMLImageElement>>();
  const sourceDocs = new Map<string, Promise<PDFDocument>>();
  const embeddedPages = new Map<string, Promise<PDFEmbeddedPage>>();
  const embeddedJpgs = new Map<string, Promise<PDFImage>>();
  const loadedFontSpecs = new Set<string>();

  const scratchCanvas = document.createElement("canvas");
  const scratchCtx = scratchCanvas.getContext("2d");
  if (!scratchCtx) throw new Error("Failed to get canvas context");

  const measureCanvas = document.createElement("canvas");
  const measureCtx = measureCanvas.getContext("2d");
  if (!measureCtx) throw new Error("Failed to get canvas context");

  const getBackgroundDoc = (url: string): Promise<PDFDocument> => {
    let cached = sourceDocs.get(url);
    if (!cached) {
      cached = fetch(url)
        .then((r) => {
          if (!r.ok) throw new Error(`PDF background: HTTP ${r.status}`);
          return r.arrayBuffer();
        })
        .then((bytes) => PDFDocument.load(bytes));
      sourceDocs.set(url, cached);
    }
    return cached;
  };

  const getBackgroundPage = async (ref: PdfBackgroundRef) => {
    const sourceDoc = await getBackgroundDoc(ref.url);
    const page = sourceDoc.getPage(ref.page);
    return { page, box: page.getMediaBox() };
  };

  return {
    getFont,
    getImage(url) {
      let cached = images.get(url);
      if (!cached) {
        cached = loadImage(url);
        images.set(url, cached);
      }
      return cached;
    },
    getBackgroundPage,
    getEmbeddedBackground(ref) {
      const key = `${ref.url}#${ref.page}`;
      let cached = embeddedPages.get(key);
      if (!cached) {
        cached = getBackgroundPage(ref).then(({ page, box }) =>
          doc.embedPage(
            page,
            { left: box.x, bottom: box.y, right: box.x + box.width, top: box.y + box.height },
            [1, 0, 0, 1, -box.x, -box.y],
          ),
        );
        embeddedPages.set(key, cached);
      }
      return cached;
    },
    getEmbeddedJpg(url, img, width, height) {
      const key = `${url}#${width}x${height}`;
      let cached = embeddedJpgs.get(key);
      if (!cached) {
        cached = doc.embedJpg(imageToJpeg(img, width, height));
        embeddedJpgs.set(key, cached);
      }
      return cached;
    },
    async ensureFontsLoaded(textLayers) {
      const keys = fontSpecKeys(textLayers);
      if (keys.every((k) => loadedFontSpecs.has(k))) return;
      await loadFontsForTextLayers(textLayers);
      for (const k of keys) loadedFontSpecs.add(k);
    },
    scratchCanvas,
    scratchCtx,
    measureCtx,
    dispose() {
      scratchCanvas.width = 0;
      scratchCanvas.height = 0;
      measureCanvas.width = 0;
      measureCanvas.height = 0;
    },
  };
}

export async function renderCertificatePdf(
  pages: CertificatePdfPage[],
  meta: { title?: string } = {},
  options: CertificatePdfOptions = {},
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setCreator("Certify");
  doc.setProducer("Certify");
  if (meta.title) doc.setTitle(meta.title);

  const resources = createJobResources(doc);
  const mode = options.mode ?? "full";
  const print = mode === "print" ? (options.print ?? resolvePrintSettings(undefined)) : null;

  try {
    for (const [index, input] of pages.entries()) {
      const pagePrint = mode === "print" ? (input.print ?? print) : null;
      await addPage(doc, input, resources, {
        mode,
        print: pagePrint,
        calibration: Boolean(options.calibration && pagePrint),
      });
      options.onProgress?.(index + 1, pages.length);
      if ((index + 1) % YIELD_EVERY_PAGES === 0) {
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
    }
  } finally {
    resources.dispose();
  }

  return doc.save();
}

interface PageOptions {
  mode: RenderMode;
  print: ResolvedPrintSettings | null;
  calibration: boolean;
}

/** The background's first-page size in millimetres, so pages keep it when no size is given. */
function backgroundSize(width: number, height: number): PageSize {
  return { widthMm: (width / 72) * 25.4, heightMm: (height / 72) * 25.4 };
}

async function addPage(
  doc: PDFDocument,
  input: CertificatePdfPage,
  resources: PdfJobResources,
  { mode, print, calibration }: PageOptions,
): Promise<void> {
  await resources.ensureFontsLoaded(input.textLayers);

  // Layer coordinates are relative to the PNG template, so its pixel size defines the layout space.
  const img = await resources.getImage(input.templateImageUrl);
  const width = input.width ?? img.naturalWidth;
  const height = input.height ?? img.naturalHeight;

  // A page's content is drawn relative to its MediaBox, whose origin is not always (0, 0) (Canva
  // exports use e.g. 8.58): embed with the whole box and move its corner to the origin.
  const bgInfo = input.background ? await resources.getBackgroundPage(input.background) : null;
  const box = bgInfo?.box;

  // One page size for both modes: positions are the same millimetres on paper in either.
  const size =
    input.page ?? (box ? backgroundSize(box.width, box.height) : pageSizeOf(null, width, height));
  const { sx, sy, pageW, pageH } = pageGeometry(size, width, height);
  if (Math.abs(sx / sy - 1) > 0.01) {
    throw new Error("Page size and template image have different aspect ratios");
  }
  const geo: PageGeometry = { sx, sy, pageH };
  const page = doc.addPage([pageW, pageH]);

  // The paper's own design: always in the full version, in the print version only when the
  // template says the background is printed too (a plain back page with its tables in the image).
  if (isDrawnIn(mode, input.backgroundLayer ?? "preprinted")) {
    if (input.background && bgInfo) {
      const background = await resources.getEmbeddedBackground(input.background);
      page.drawPage(background, { x: 0, y: 0, width: pageW, height: pageH });
    } else {
      const image = await resources.getEmbeddedJpg(input.templateImageUrl, img, width, height);
      page.drawImage(image, { x: 0, y: 0, width: pageW, height: pageH });
    }
  }

  // The printer's calibration moves everything it prints, never the page.
  const shifted = Boolean(print && (print.offsetXMm || print.offsetYMm));
  if (print && shifted) {
    page.pushOperators(
      pushGraphicsState(),
      translate(mmToPt(print.offsetXMm), -mmToPt(print.offsetYMm)),
    );
  }
  const monochrome = Boolean(print?.forceMonochrome);

  const canvas = resources.scratchCanvas;
  const target = resources.scratchCtx;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  } else {
    target.setTransform(1, 0, 0, 1, 0, 0);
    target.clearRect(0, 0, width, height);
  }

  target.save();
  const recorder = createRecordingContext(target);
  try {
    // Black ink: every text and line in black, except layers that keep their colour (keepColor).
    await drawCertificateLayers(recorder.ctx, input, width, height, {
      skipQr: true,
      mode,
      ink: monochrome ? BLACK : undefined,
    });
  } finally {
    target.restore();
  }

  // Photo layers stay raster; they were painted on the canvas, which is otherwise transparent.
  if (recorder.imageCount() > 0) {
    const overlay = await doc.embedPng(canvas.toDataURL("image/png"));
    page.drawImage(overlay, { x: 0, y: 0, width: pageW, height: pageH });
  }

  for (const layer of input.qrLayers ?? []) {
    if (!isDrawnIn(mode, printLayerOf(layer, "qr"))) continue;
    const ink = monochrome && !layer.keepColor;
    drawQRCode(page, ink ? { ...layer, foregroundColor: BLACK } : layer, width, height, geo);
  }

  const measure = resources.measureCtx;

  for (const op of recorder.ops) {
    if (op.kind === "rect") {
      drawRect(page, op, geo);
      continue;
    }
    if (!op.text.trim()) continue;
    const parsed = parseCanvasFont(op.font);
    const fontUrl = parsed && op.identity ? resolveFontFile(parsed) : null;
    try {
      if (!parsed || !fontUrl) throw new Error("font not embeddable");
      drawText(page, op, await resources.getFont(fontUrl), parsed.sizePx, measure, geo);
    } catch {
      await drawTextAsImage(doc, page, op, measure, geo);
    }
  }

  if (calibration) await drawCalibration(doc, page, pageW, pageH);
  if (print && shifted) page.pushOperators(popGraphicsState());
}

/** The template image as JPEG bytes (pdf-lib embeds PNG and JPEG only; templates may be WebP). */
function imageToJpeg(img: HTMLImageElement, width: number, height: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  try {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Failed to get canvas context");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", 0.92);
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

/**
 * Test marks for one sheet of blank paper: a crosshair 10 mm in from each corner and a millimetre
 * ruler along every edge, drawn with the printer offset like the certificate itself. Where they land
 * on the paper tells how far the printer is off.
 */
async function drawCalibration(
  doc: PDFDocument,
  page: PDFPage,
  pageW: number,
  pageH: number,
): Promise<void> {
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const ink = rgb(0, 0, 0);
  const mm = mmToPt;
  const line = (x1: number, y1: number, x2: number, y2: number, thickness = 0.4) =>
    page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness, color: ink });

  const inset = mm(10);
  const arm = mm(6);
  for (const [cx, cy] of [
    [inset, pageH - inset],
    [pageW - inset, pageH - inset],
    [inset, inset],
    [pageW - inset, inset],
  ]) {
    line(cx - arm, cy, cx + arm, cy);
    line(cx, cy - arm, cx, cy + arm);
    page.drawCircle({ x: cx, y: cy, size: mm(2), borderColor: ink, borderWidth: 0.4 });
  }

  const widthMm = Math.floor((pageW / 72) * 25.4);
  const heightMm = Math.floor((pageH / 72) * 25.4);
  const tick = (n: number) => mm(n % 10 === 0 ? 5 : n % 5 === 0 ? 3 : 1.5);
  for (let n = 0; n <= widthMm; n++) {
    const x = mm(n);
    line(x, pageH, x, pageH - tick(n), 0.25);
    line(x, 0, x, tick(n), 0.25);
    if (n % 10 === 0 && n > 0 && n < widthMm) {
      page.drawText(String(n), { x: x + 1, y: pageH - mm(7), size: 5, font, color: ink });
    }
  }
  for (let n = 0; n <= heightMm; n++) {
    const y = pageH - mm(n);
    line(0, y, tick(n), y, 0.25);
    line(pageW, y, pageW - tick(n), y, 0.25);
    if (n % 10 === 0 && n > 0 && n < heightMm) {
      page.drawText(String(n), { x: mm(6), y: y - 2, size: 5, font, color: ink });
    }
  }
}

function drawText(
  page: PDFPage,
  op: RecordedText,
  pdfFont: PdfFont,
  sizePx: number,
  measure: CanvasRenderingContext2D,
  geo: PageGeometry,
): void {
  measure.font = op.font;
  measure.textAlign = "left";
  measure.textBaseline = "alphabetic";
  const widthPx = measure.measureText(op.text).width;
  // Where the alphabetic baseline sits relative to the baseline the renderer used ("top").
  const ascentAlphabetic = measure.measureText("H").actualBoundingBoxAscent;
  measure.textBaseline = op.baseline;
  const baselineY = op.y + ascentAlphabetic - measure.measureText("H").actualBoundingBoxAscent;

  const left =
    op.align === "center"
      ? op.x - widthPx / 2
      : op.align === "right" || op.align === "end"
        ? op.x - widthPx
        : op.x;

  const { font, layout } = pdfFont;
  const size = sizePx * geo.sx;
  const upm = layout.unitsPerEm;

  // Glyph by glyph with the font's own kerning and ligatures, like the browser lays text out
  // (pdf-lib's drawText positions glyphs by their plain advance widths only).
  const run = layout.layout(op.text);
  const parts: (PDFHexString | PDFNumber)[] = [];
  let kernedUnits = 0;
  run.glyphs.forEach((glyph, i) => {
    const advance = run.positions[i].xAdvance;
    kernedUnits += advance;
    parts.push(font.encodeText(String.fromCodePoint(...glyph.codePoints)));
    const kern = advance - glyph.advanceWidth;
    if (kern) parts.push(PDFNumber.of((-kern * 1000) / upm));
  });
  // Whatever still differs from the browser's width (e.g. a substituted font) is spread over the
  // glyphs so line ends (right/center alignment) stay where they are in the PNG.
  const target = widthPx * geo.sx;
  const natural = (kernedUnits / upm) * size;
  const glyphs = run.glyphs.length;
  const spacing =
    glyphs > 0 && Math.abs(target - natural) < target * 0.08 ? (target - natural) / glyphs : 0;

  const { color, alpha } = parseColor(op.fill);
  const opacity = alpha * op.alpha;
  if (opacity < 0.999) {
    // Transparent text is rare; pdf-lib's own path handles the graphics state for opacity.
    page.pushOperators(pushGraphicsState(), setCharacterSpacing(spacing));
    page.drawText(op.text, {
      x: left * geo.sx,
      y: geo.pageH - baselineY * geo.sy,
      size,
      font,
      color,
      opacity,
    });
    page.pushOperators(popGraphicsState());
    return;
  }

  const array = PDFArray.withContext(page.doc.context);
  parts.forEach((part) => array.push(part));
  const fontKey = page.node.newFontDictionary(font.name, font.ref);
  page.pushOperators(
    pushGraphicsState(),
    setFillingRgbColor(color.red, color.green, color.blue),
    setCharacterSpacing(spacing),
    beginText(),
    setFontAndSize(fontKey, size),
    moveText(left * geo.sx, geo.pageH - baselineY * geo.sy),
    PDFOperator.of(PDFOperatorNames.ShowTextAdjusted, [array]),
    endText(),
    popGraphicsState(),
  );
}

/** Fallback for fonts we cannot embed: the browser draws the text at RASTER_SCALE resolution. */
async function drawTextAsImage(
  doc: PDFDocument,
  page: PDFPage,
  op: RecordedText,
  probe: CanvasRenderingContext2D,
  geo: PageGeometry,
): Promise<void> {
  probe.font = op.font;
  probe.textAlign = op.align;
  probe.textBaseline = op.baseline;
  const m = probe.measureText(op.text);
  const pad = 2;
  const x0 = op.x - m.actualBoundingBoxLeft - pad;
  const y0 = op.y - m.actualBoundingBoxAscent - pad;
  const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight + pad * 2;
  const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent + pad * 2;
  if (!(w > 0 && h > 0)) return;

  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(w * RASTER_SCALE);
  canvas.height = Math.ceil(h * RASTER_SCALE);
  let dataUrl: string;
  try {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(RASTER_SCALE, RASTER_SCALE);
    ctx.font = op.font;
    ctx.textAlign = op.align;
    ctx.textBaseline = op.baseline;
    ctx.fillStyle = op.fill;
    ctx.globalAlpha = op.alpha;
    ctx.fillText(op.text, op.x - x0, op.y - y0);
    dataUrl = canvas.toDataURL("image/png");
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }

  const image = await doc.embedPng(dataUrl);
  page.drawImage(image, {
    x: x0 * geo.sx,
    y: geo.pageH - (y0 + h) * geo.sy,
    width: w * geo.sx,
    height: h * geo.sy,
  });
}

function drawRect(page: PDFPage, op: RecordedRect, geo: PageGeometry): void {
  const { color, alpha } = parseColor(op.fill);
  page.drawRectangle({
    x: op.x * geo.sx,
    y: geo.pageH - (op.y + op.height) * geo.sy,
    width: op.width * geo.sx,
    height: op.height * geo.sy,
    color,
    opacity: alpha * op.alpha,
  });
}

/** QR code as one vector path, same box and modules as the PNG (margin 0). */
function drawQRCode(
  page: PDFPage,
  layer: RenderQRLayer,
  canvasWidth: number,
  canvasHeight: number,
  geo: PageGeometry,
): void {
  if (!layer.qrData) return;
  const box = resolveQRBox(layer, canvasWidth, canvasHeight);
  const qr = QRCode.create(layer.qrData, {
    errorCorrectionLevel: layer.errorCorrectionLevel || "M",
  });
  const n = qr.modules.size;
  const cellW = (box.width / n) * geo.sx;
  const cellH = (box.height / n) * geo.sy;

  // Runs of dark modules per row, in points relative to the box's top-left corner (SVG y-down).
  let path = "";
  for (let row = 0; row < n; row++) {
    let col = 0;
    while (col < n) {
      if (!qr.modules.get(row, col)) {
        col++;
        continue;
      }
      const start = col;
      while (col < n && qr.modules.get(row, col)) col++;
      path += `M${start * cellW} ${row * cellH}h${(col - start) * cellW}v${cellH}h${-(col - start) * cellW}z`;
    }
  }

  const left = box.x * geo.sx;
  const top = geo.pageH - box.y * geo.sy;
  const opacity = layer.opacity ?? 1;
  const dark = parseColor(layer.foregroundColor || "#000000");
  const light = parseColor(layer.backgroundColor || "#FFFFFF");

  const rotated = !!layer.rotation;
  if (rotated) {
    const cx = left + (box.width * geo.sx) / 2;
    const cy = top - (box.height * geo.sy) / 2;
    page.pushOperators(
      pushGraphicsState(),
      translate(cx, cy),
      rotateDegrees(-layer.rotation),
      translate(-cx, -cy),
    );
  }
  if (light.alpha > 0) {
    page.drawRectangle({
      x: left,
      y: top - box.height * geo.sy,
      width: box.width * geo.sx,
      height: box.height * geo.sy,
      color: light.color,
      opacity: light.alpha * opacity,
    });
  }
  if (path) {
    page.drawSvgPath(path, {
      x: left,
      y: top,
      color: dark.color,
      opacity: dark.alpha * opacity,
      borderWidth: 0,
    });
  }
  if (rotated) page.pushOperators(popGraphicsState());
}

const NAMED_COLORS: Record<string, string> = {
  black: "#000000",
  white: "#ffffff",
  red: "#ff0000",
  green: "#008000",
  blue: "#0000ff",
  yellow: "#ffff00",
  orange: "#ffa500",
  purple: "#800080",
  pink: "#ffc0cb",
  cyan: "#00ffff",
  gray: "#808080",
  grey: "#808080",
  silver: "#c0c0c0",
  navy: "#000080",
  gold: "#ffd700",
};

/** Canvas colour string (#rgb, #rrggbb, #rrggbbaa, rgb(), rgba(), common named colours) to pdf-lib RGB. */
function parseColor(value: string): { color: RGB; alpha: number } {
  const raw = value.trim().toLowerCase();
  if (raw === "transparent") return { color: rgb(1, 1, 1), alpha: 0 };
  const v = NAMED_COLORS[raw] ?? raw;
  let hex = v.startsWith("#") ? v.slice(1) : "";
  if (hex.length === 3 || hex.length === 4) hex = [...hex].map((c) => c + c).join("");
  if (/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(hex)) {
    const n = (i: number) => parseInt(hex.slice(i, i + 2), 16);
    return {
      color: rgb(n(0) / 255, n(2) / 255, n(4) / 255),
      alpha: hex.length === 8 ? n(6) / 255 : 1,
    };
  }
  const m = v.match(/^rgba?\(([^)]+)\)$/i);
  if (m) {
    const [r, g, b, a] = m[1]
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(Number);
    return { color: rgb(r / 255, g / 255, b / 255), alpha: Number.isFinite(a) ? a : 1 };
  }
  return { color: rgb(0, 0, 0), alpha: 1 };
}
