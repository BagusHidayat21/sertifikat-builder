import { ImageResponse } from "next/og";
import { createTranslator } from "@/contexts/language/config";
import { rosettePath, waveTilePaths } from "@/lib/render/guilloche";

// Link previews (WhatsApp, LinkedIn, ...). Crawlers send no cookie, so the image is Indonesian.
const t = createTranslator("id");

export const alt = t("landing.meta.title");
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const waves = waveTilePaths({ width: 40, height: 24, count: 4 });
const band = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="24"><defs><pattern id="w" width="40" height="24" patternUnits="userSpaceOnUse">${waves
  .map(
    (d) => `<path d="${d}" fill="none" stroke="#127FE8" stroke-opacity="0.45" stroke-width="1"/>`,
  )
  .join("")}</pattern></defs><rect width="1200" height="24" fill="url(#w)"/></svg>`;
const rosette = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-130 -130 260 260" width="260" height="260"><path d="${rosettePath(
  { cx: 0, cy: 0, outer: 100, inner: 30, pen: 28 },
)}" fill="none" stroke="#127FE8" stroke-opacity="0.35" stroke-width="1.2"/></svg>`;
const toDataUrl = (svg: string) =>
  `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: "#FFFFFF",
        color: "#0E2A47",
        position: "relative",
      }}
    >
      <img
        src={toDataUrl(band)}
        width={1200}
        height={24}
        alt=""
        style={{ position: "absolute", top: 36 }}
      />
      <img
        src={toDataUrl(band)}
        width={1200}
        height={24}
        alt=""
        style={{ position: "absolute", bottom: 36 }}
      />
      <img
        src={toDataUrl(rosette)}
        width={260}
        height={260}
        alt=""
        style={{ position: "absolute", right: 90, top: 185 }}
      />
      <div
        style={{ display: "flex", flexDirection: "column", padding: "160px 96px 0", maxWidth: 860 }}
      >
        <div
          style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 34, fontWeight: 700 }}
        >
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 26,
              background: "#127FE8",
              color: "#FFFFFF",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 34,
            }}
          >
            C
          </div>
          <span style={{ color: "#127FE8" }}>Certify</span>
        </div>
        <div style={{ marginTop: 48, fontSize: 72, fontWeight: 700, lineHeight: 1.1 }}>
          {t("landing.hero.title")}
        </div>
      </div>
    </div>,
    size,
  );
}
