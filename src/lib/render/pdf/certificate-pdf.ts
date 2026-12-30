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
import { PDFDocument, popGraphicsState, pushGraphicsState, translate } from "pdf-lib";
import type { PageSize, PdfBackgroundRef, PrintLayer } from "@/types/template-layout";
import { drawCertificateLayers, type RenderCertificateParams } from "../certificate-render";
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
import {
  drawCalibration,
  drawQRCode,
  drawRect,
  drawText,
  drawTextAsImage,
  type PageGeometry,
} from "./pdf-draw-ops";
import { parseCanvasFont, resolveFontFile } from "./pdf-fonts";
import {
  convertCanvasToGrayscale,
  createJobResources,
  type PdfJobResources,
} from "./pdf-resources";
import { createRecordingContext } from "./recording-context";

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

const BLACK = "#000000";

// Yield periodically so large print jobs (hundreds/thousands of pages) keep progress painting.
const YIELD_EVERY_PAGES = 5;

export async function renderCertificatePdf(
  pages: CertificatePdfPage[],
  meta: { title?: string } = {},
  options: CertificatePdfOptions = {},
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setCreator("Certivo");
  doc.setProducer("Certivo");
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

  // A page's content is drawn relative to its MediaBox, whose origin is not always (0, 0).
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

  const monochrome = Boolean(print?.forceMonochrome);

  if (isDrawnIn(mode, input.backgroundLayer ?? "preprinted")) {
    if (input.background && bgInfo) {
      const background = await resources.getEmbeddedBackground(input.background);
      page.drawPage(background, { x: 0, y: 0, width: pageW, height: pageH });
    } else {
      const image = await resources.getEmbeddedJpg(
        input.templateImageUrl,
        img,
        width,
        height,
        monochrome,
      );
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
    if (monochrome) convertCanvasToGrayscale(target, width, height);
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
