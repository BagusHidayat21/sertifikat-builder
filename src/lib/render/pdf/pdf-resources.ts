import {
  PDFDocument,
  type PDFEmbeddedPage,
  type PDFImage,
  type PDFPage,
} from "pdf-lib";
import type { PdfBackgroundRef } from "@/types/template-layout";
import type { RenderTextLayer } from "../certificate-render-types";
import { loadFontsForTextLayers } from "../utils/font-loader";
import { loadImage } from "../utils/image-loader";
import { createFontCache, type PdfFont } from "./pdf-fonts";

export interface PdfJobResources {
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
    grayscale?: boolean,
  ) => Promise<PDFImage>;
  ensureFontsLoaded: (textLayers: RenderTextLayer[]) => Promise<void>;
  scratchCanvas: HTMLCanvasElement;
  scratchCtx: CanvasRenderingContext2D;
  measureCtx: CanvasRenderingContext2D;
  dispose: () => void;
}

/** Convert raster canvas pixels in-place to grayscale (Rec. 709), preserving alpha. */
export function convertCanvasToGrayscale(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): void {
  const imageData = ctx.getImageData(0, 0, width, height);
  const { data } = imageData;
  for (let i = 0; i < data.length; i += 4) {
    const gray = Math.round(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]);
    data[i] = gray;
    data[i + 1] = gray;
    data[i + 2] = gray;
  }
  ctx.putImageData(imageData, 0, 0);
}

/** The template image as JPEG bytes (pdf-lib embeds PNG and JPEG only; templates may be WebP). */
function imageToJpeg(
  img: HTMLImageElement,
  width: number,
  height: number,
  grayscale = false,
): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  try {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Failed to get canvas context");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    if (grayscale) convertCanvasToGrayscale(ctx, width, height);
    return canvas.toDataURL("image/jpeg", 0.92);
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

function fontSpecKeys(textLayers: RenderTextLayer[]): string[] {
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

export function createJobResources(doc: PDFDocument): PdfJobResources {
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
    getEmbeddedJpg(url, img, width, height, grayscale = false) {
      const key = `${url}#${width}x${height}${grayscale ? ":gray" : ""}`;
      let cached = embeddedJpgs.get(key);
      if (!cached) {
        cached = doc.embedJpg(imageToJpeg(img, width, height, grayscale));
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
