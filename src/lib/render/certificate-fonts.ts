/**
 * Certificate font families served from public/fonts (SIL OFL), by weight and style. The PDF
 * writer embeds them, and the browser registers them under their real family names so the canvas
 * renderer and the layout editor draw with them on every page, whatever fonts the page itself loads.
 */

export type FontFaceFiles = Record<number, { normal?: string; italic?: string }>;

export const OPEN_SANS_FILES: FontFaceFiles = {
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
};

export const POPPINS_FILES: FontFaceFiles = {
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
};

/**
 * Families registered in the browser. Arial is left out on purpose: registering it would also
 * change interface text that names Arial, and the browser has its own (or a metric-compatible) Arial.
 */
const WEB_FONTS: Record<string, FontFaceFiles> = {
  "Open Sans": OPEN_SANS_FILES,
  Poppins: POPPINS_FILES,
};

let registered = false;

/**
 * Adds the certificate fonts to `document.fonts` once. The faces download only when something
 * uses them (a canvas render or editor text), so calling this costs nothing up front.
 */
export function registerCertificateFonts(): void {
  if (registered || typeof document === "undefined" || typeof FontFace === "undefined") return;
  registered = true;
  for (const [family, faces] of Object.entries(WEB_FONTS)) {
    for (const [weight, files] of Object.entries(faces)) {
      for (const style of ["normal", "italic"] as const) {
        const url = files[style];
        if (!url) continue;
        document.fonts.add(new FontFace(family, `url(${url})`, { weight, style }));
      }
    }
  }
}
