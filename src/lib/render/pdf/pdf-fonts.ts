import fontkit, { type Font as LayoutFont } from "@pdf-lib/fontkit";
import type { PDFDocument, PDFFont } from "pdf-lib";

// Arial and Helvetica are drawn with Liberation Sans: same glyph widths, so the layout (wrapping,
// alignment) is identical to the browser's Arial, and the PDF may embed it (Arial itself it may not).
const LIBERATION_SANS: Record<number, { normal?: string; italic?: string }> = {
  400: {
    normal: "/fonts/liberation-sans/LiberationSans-Regular.ttf",
    italic: "/fonts/liberation-sans/LiberationSans-Italic.ttf",
  },
  700: {
    normal: "/fonts/liberation-sans/LiberationSans-Bold.ttf",
    italic: "/fonts/liberation-sans/LiberationSans-BoldItalic.ttf",
  },
};

/**
 * Fonts that can be embedded in PDFs (static TTFs in public/fonts, SIL OFL).
 * Text in any other family (Calibri, Times New Roman, ...) is drawn as a high-resolution image instead.
 * To support a new family: add its TTFs under public/fonts/<family>/ and list them here.
 */
const FONT_FILES: Record<string, Record<number, { normal?: string; italic?: string }>> = {
  arial: LIBERATION_SANS,
  helvetica: LIBERATION_SANS,
  "liberation sans": LIBERATION_SANS,
  "open sans": {
    400: {
      normal: "/fonts/open-sans/OpenSans-Regular.ttf",
      italic: "/fonts/open-sans/OpenSans-Italic.ttf",
    },
    600: {
      normal: "/fonts/open-sans/OpenSans-SemiBold.ttf",
      italic: "/fonts/open-sans/OpenSans-SemiBoldItalic.ttf",
    },
    700: {
      normal: "/fonts/open-sans/OpenSans-Bold.ttf",
      italic: "/fonts/open-sans/OpenSans-BoldItalic.ttf",
    },
  },
  poppins: {
    400: {
      normal: "/fonts/poppins/Poppins-Regular.ttf",
      italic: "/fonts/poppins/Poppins-Italic.ttf",
    },
    500: {
      normal: "/fonts/poppins/Poppins-Medium.ttf",
      italic: "/fonts/poppins/Poppins-MediumItalic.ttf",
    },
    600: {
      normal: "/fonts/poppins/Poppins-SemiBold.ttf",
      italic: "/fonts/poppins/Poppins-SemiBoldItalic.ttf",
    },
    700: {
      normal: "/fonts/poppins/Poppins-Bold.ttf",
      italic: "/fonts/poppins/Poppins-BoldItalic.ttf",
    },
  },
};

export interface ParsedFont {
  family: string;
  weight: number;
  italic: boolean;
  sizePx: number;
}

/** Parses a canvas `ctx.font` value such as `italic 600 25px "Open Sans"`. */
export function parseCanvasFont(font: string): ParsedFont | null {
  const m = font.match(/^(.*?)(\d+(?:\.\d+)?)px(?:\/\S+)?\s+(.+)$/);
  if (!m) return null;
  const [, prefix, size, families] = m;
  const family = families
    .split(",")[0]
    .trim()
    .replace(/^["']|["']$/g, "");
  const weightToken = prefix.match(/\b(bold|bolder|lighter|[1-9]00)\b/)?.[1];
  const weight =
    weightToken === "bold" || weightToken === "bolder"
      ? 700
      : weightToken === "lighter"
        ? 300
        : weightToken
          ? Number(weightToken)
          : 400;
  return { family, weight, italic: /\b(italic|oblique)\b/.test(prefix), sizePx: Number(size) };
}

/** Embeddable file for a font, following CSS matching (style first, then nearest weight). */
export function resolveFontFile(font: ParsedFont): string | null {
  const faces = FONT_FILES[font.family.toLowerCase()];
  if (!faces) return null;
  const style = font.italic ? "italic" : "normal";
  const weights = Object.keys(faces).map(Number);
  const withStyle = weights.filter((w) => faces[w][style]);
  const pool = withStyle.length > 0 ? withStyle : weights;
  pool.sort((a, b) => {
    const d = Math.abs(a - font.weight) - Math.abs(b - font.weight);
    if (d !== 0) return d;
    // Equal distance: heavier for bold-ish requests, lighter otherwise (as browsers do).
    return font.weight >= 500 ? b - a : a - b;
  });
  const face = faces[pool[0]];
  return face[style] ?? face.normal ?? face.italic ?? null;
}

/** An embedded PDF font plus the same font opened for text layout (kerning, ligatures). */
export interface PdfFont {
  font: PDFFont;
  layout: LayoutFont;
}

/** Embeds each font file once per document. */
export function createFontCache(doc: PDFDocument) {
  const cache = new Map<string, Promise<PdfFont>>();
  return (url: string): Promise<PdfFont> => {
    let font = cache.get(url);
    if (!font) {
      font = fetch(url)
        .then((r) => {
          if (!r.ok) throw new Error(`Font ${url}: HTTP ${r.status}`);
          return r.arrayBuffer();
        })
        .then(async (bytes) => ({
          font: await doc.embedFont(bytes, { subset: true }),
          layout: fontkit.create(new Uint8Array(bytes)),
        }));
      cache.set(url, font);
    }
    return font;
  };
}
