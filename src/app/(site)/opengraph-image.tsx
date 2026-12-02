import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { createTranslator } from "@/contexts/language/config";
import { rosettePath, waveTilePaths } from "@/lib/render/guilloche";

/**
 * Link preview (WhatsApp, LinkedIn, X, ...), drawn like the certificate on the page: a guilloché
 * frame and centred content. Centred on purpose: chat apps often crop previews to the middle.
 * Crawlers send no cookie, so the text is Indonesian. Rendered once at build time.
 */
const t = createTranslator("id");

export const alt = t("landing.meta.title");
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#0E2A47";
const INK_SOFT = "#4A6580";
const BRAND = "#127FE8";

const EDGE = 28; // distance from the image edge to the frame band
const BAND = 22; // thickness of the frame band
const TILE = 32; // one wave length of the band pattern

/** Swaps x and y in an "Mx yLx y…" path, turning a horizontal wave into a vertical one. */
function transpose(path: string): string {
  return path.replace(/(-?[\d.]+) (-?[\d.]+)/g, "$2 $1");
}

/**
 * A strip of interlaced waves. The vertical strip draws transposed waves instead of rotating the
 * pattern: the image renderer (resvg) mis-scales rotated patterns.
 */
function band(width: number, height: number, vertical: boolean): string {
  const tileWidth = vertical ? BAND : TILE;
  const tileHeight = vertical ? TILE : BAND;
  const waves = waveTilePaths({ width: TILE, height: BAND, count: 4 })
    .map((d) => (vertical ? transpose(d) : d))
    .map(
      (d) => `<path d="${d}" fill="none" stroke="${BRAND}" stroke-opacity="0.5" stroke-width="1"/>`,
    )
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs><pattern id="w" width="${tileWidth}" height="${tileHeight}" patternUnits="userSpaceOnUse">${waves}</pattern></defs><rect width="${width}" height="${height}" fill="url(#w)"/></svg>`;
}

// Ten-petal rosette (outer : inner = 10 : 3), on a white disc that covers where the bands meet.
const rosette = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-34 -34 68 68" width="68" height="68"><circle r="30" fill="#FFFFFF"/><path d="${rosettePath(
  { cx: 0, cy: 0, outer: 20, inner: 6, pen: 12 },
)}" fill="none" stroke="${BRAND}" stroke-opacity="0.6" stroke-width="0.8"/></svg>`;

const svgUrl = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

export default async function OpenGraphImage() {
  const [display, sans, logo] = await Promise.all([
    readFile(join(process.cwd(), "public/fonts/domine/Domine-Bold.ttf")),
    readFile(join(process.cwd(), "public/fonts/plus-jakarta-sans/PlusJakartaSans-Medium.ttf")),
    readFile(join(process.cwd(), "public/headerdark.png")),
  ]);

  const acrossWidth = size.width - EDGE * 2;
  const downHeight = size.height - EDGE * 2;
  const across = svgUrl(band(acrossWidth, BAND, false));
  const down = svgUrl(band(BAND, downHeight, true));
  const corners = [
    { left: EDGE + BAND / 2 - 34, top: EDGE + BAND / 2 - 34 },
    { left: size.width - EDGE - BAND / 2 - 34, top: EDGE + BAND / 2 - 34 },
    { left: EDGE + BAND / 2 - 34, top: size.height - EDGE - BAND / 2 - 34 },
    { left: size.width - EDGE - BAND / 2 - 34, top: size.height - EDGE - BAND / 2 - 34 },
  ];

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#FFFFFF",
        position: "relative",
      }}
    >
      {/* Frame: four wave bands, a hairline inside them, a rosette on each corner. */}
      {/* Explicit sizes: without them the image renderer stretches the strips. */}
      <img
        src={across}
        alt=""
        width={acrossWidth}
        height={BAND}
        style={{ position: "absolute", left: EDGE, top: EDGE }}
      />
      <img
        src={across}
        alt=""
        width={acrossWidth}
        height={BAND}
        style={{ position: "absolute", left: EDGE, bottom: EDGE }}
      />
      <img
        src={down}
        alt=""
        width={BAND}
        height={downHeight}
        style={{ position: "absolute", left: EDGE, top: EDGE }}
      />
      <img
        src={down}
        alt=""
        width={BAND}
        height={downHeight}
        style={{ position: "absolute", right: EDGE, top: EDGE }}
      />
      <div
        style={{
          position: "absolute",
          inset: EDGE + BAND + 10,
          border: `1px solid ${BRAND}`,
          opacity: 0.35,
        }}
      />
      {corners.map((corner) => (
        <img
          key={`${corner.left}-${corner.top}`}
          src={svgUrl(rosette)}
          alt=""
          width={68}
          height={68}
          style={{ position: "absolute", ...corner }}
        />
      ))}

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          maxWidth: 940,
        }}
      >
        <img
          src={`data:image/png;base64,${logo.toString("base64")}`}
          alt=""
          width={190}
          height={64}
        />
        <div
          style={{
            marginTop: 44,
            fontFamily: "Domine",
            fontSize: 64,
            lineHeight: 1.15,
            color: INK,
            letterSpacing: "-0.01em",
          }}
        >
          {t("landing.hero.title")}
        </div>
        <div
          style={{ marginTop: 28, fontFamily: "Plus Jakarta Sans", fontSize: 28, color: INK_SOFT }}
        >
          {t("landing.og.subtitle")}
        </div>
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: "Domine", data: display, weight: 700, style: "normal" },
        { name: "Plus Jakarta Sans", data: sans, weight: 500, style: "normal" },
      ],
    },
  );
}
