import QRCode from "qrcode";
import {
  PDFArray,
  type PDFDocument,
  type PDFHexString,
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
  rotateDegrees,
  setCharacterSpacing,
  setFillingRgbColor,
  setFontAndSize,
  StandardFonts,
  translate,
} from "pdf-lib";
import type { RenderQRLayer } from "../certificate-render-types";
import { mmToPt } from "../print-mode";
import { resolveQRBox } from "../utils/qr-render";
import { parsePdfColor as parseColor } from "./color";
import type { PdfFont } from "./pdf-fonts";
import type { RecordedRect, RecordedText } from "./recording-context";

/** Scale from template pixels to PDF points, plus page height for the flipped y axis. */
export interface PageGeometry {
  sx: number;
  sy: number;
  pageH: number;
}

// Text drawn by the browser is supersampled this much when it has to fall back to an image.
const RASTER_SCALE = 4;

/**
 * Test marks for one sheet of blank paper: a crosshair 10 mm in from each corner and a millimetre
 * ruler along every edge, drawn with the printer offset like the certificate itself. Where they land
 * on the paper tells how far the printer is off.
 */
export async function drawCalibration(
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

export function drawText(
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
export async function drawTextAsImage(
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

export function drawRect(page: PDFPage, op: RecordedRect, geo: PageGeometry): void {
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
export function drawQRCode(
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
