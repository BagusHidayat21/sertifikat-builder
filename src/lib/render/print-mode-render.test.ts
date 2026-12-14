import { describe, expect, it } from "vitest";
import {
  drawCertificateLayers,
  type RenderCertificateParams,
  type RenderTextLayer,
} from "./certificate-render";
import type { RenderMode } from "./print-mode";

interface Drawn {
  kind: "text" | "rect";
  text?: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  font?: string;
  fill?: string;
}

/** A canvas context that only records what is drawn and measures text by its length. */
function recordingContext() {
  const drawn: Drawn[] = [];
  const state: Record<string | symbol, unknown> = {
    font: "16px Poppins",
    fillStyle: "#000000",
    textAlign: "left",
    textBaseline: "top",
    globalAlpha: 1,
    letterSpacing: "0px",
  };
  const size = () => Number(/(\d+(?:\.\d+)?)px/.exec(String(state.font))?.[1] ?? 16);
  const ctx = new Proxy(state, {
    get(target, prop) {
      if (prop === "fillText") {
        return (text: string, x: number, y: number) =>
          drawn.push({
            kind: "text",
            text,
            x,
            y,
            font: String(target.font),
            fill: String(target.fillStyle),
          });
      }
      if (prop === "fillRect") {
        return (x: number, y: number, width: number, height: number) =>
          drawn.push({ kind: "rect", x, y, width, height, fill: String(target.fillStyle) });
      }
      if (prop === "measureText") {
        return (text: string) => ({
          width: text.length * size() * 0.55,
          actualBoundingBoxAscent: size() * 0.7,
          actualBoundingBoxDescent: size() * 0.2,
          actualBoundingBoxLeft: 0,
          actualBoundingBoxRight: text.length * size() * 0.55,
          fontBoundingBoxAscent: size() * 1.05,
          fontBoundingBoxDescent: size() * 0.35,
        });
      }
      if (prop === "getTransform") return () => ({ isIdentity: true });
      if (prop in target) return target[prop];
      return () => undefined;
    },
    set(target, prop, value) {
      target[prop] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, drawn };
}

const text = (
  id: string,
  value: string,
  extra: Partial<RenderTextLayer> = {},
): RenderTextLayer => ({
  id,
  text: value,
  xPercent: 0.5,
  yPercent: 0.3,
  fontSize: 30,
  color: "#c8161e",
  fontWeight: "bold",
  fontFamily: "Poppins",
  textAlign: "center",
  maxWidth: 900,
  lineHeight: 1.2,
  ...extra,
});

const params: RenderCertificateParams = {
  templateImageUrl: "blanko.png",
  legacyAdjustments: false,
  textLayers: [
    text("title", "SERTIFIKAT", { xPercent: 0.095, yPercent: 0.16, textAlign: "left" }),
    text("name", "ADI PURWANTO RAMADHANI", { xPercent: 0.9, yPercent: 0.42, textAlign: "right" }),
    text("motto", "Printed on the paper already", { layer: "preprinted", yPercent: 0.9 }),
    text("period", "mulai 1 Mei 2026 sampai 30 Oktober 2026 dengan hasil BAIK", {
      xPercent: 0.9,
      yPercent: 0.55,
      textAlign: "right",
      maxWidth: 400,
      fontSize: 15,
    }),
  ],
  lineLayers: [
    {
      id: "under_name",
      xPercent: 0.32,
      yPercent: 0.49,
      widthPercent: 0.57,
      thickness: 1.8,
      color: "#cf9541",
    },
    {
      id: "frame",
      xPercent: 0.05,
      yPercent: 0.05,
      widthPercent: 0.9,
      thickness: 4,
      color: "#c8161e",
      layer: "preprinted",
    },
  ],
};

async function draw(mode: RenderMode) {
  const { ctx, drawn } = recordingContext();
  await drawCertificateLayers(ctx, params, 2000, 1414, { skipQr: true, mode });
  return drawn;
}

describe("print mode renders the overlay exactly where the full version does", () => {
  it("draws every overlay text and line at identical coordinates in both modes", async () => {
    const full = await draw("full");
    const print = await draw("print");
    const overlayFull = full.filter(
      (d) => d.text !== "Printed on the paper already" && d.width !== 1800,
    );
    expect(print).toEqual(overlayFull);
    // The wrapped period text really went over several lines (so wrapping is compared too).
    expect(print.filter((d) => d.kind === "text").length).toBeGreaterThan(3);
  });

  it("leaves out what is pre-printed, and only that", async () => {
    const full = await draw("full");
    const print = await draw("print");
    expect(full.some((d) => d.text === "Printed on the paper already")).toBe(true);
    expect(print.some((d) => d.text === "Printed on the paper already")).toBe(false);
    expect(full.filter((d) => d.kind === "rect")).toHaveLength(2);
    expect(print.filter((d) => d.kind === "rect")).toHaveLength(1);
  });
});

describe("font size", () => {
  const layer = text("size", "Penghargaan", { fontSize: 26.726 });
  const sizeIn = async (legacy: boolean) => {
    const { ctx, drawn } = recordingContext();
    await drawCertificateLayers(
      ctx,
      { templateImageUrl: "x.png", textLayers: [layer], legacyAdjustments: legacy },
      2000,
      1414,
      { skipQr: true },
    );
    return drawn[0].font;
  };

  it("keeps the exact size in current layouts (15 pt on a 2000 px wide A4 page)", async () => {
    const px = Number(/([\d.]+)px/.exec(String(await sizeIn(false)))?.[1]);
    expect(px).toBeCloseTo((26.726 * 2000) / 1500, 6);
  });

  it("rounds to whole pixels in legacy layouts, as they were tuned", async () => {
    expect(await sizeIn(true)).toContain("36px");
  });
});

describe("shrinkToFit", () => {
  const name = "MUHAMMAD RIZKY PRATAMA ADI WIBOWO SAPUTRA";
  const drawName = async (shrinkToFit: boolean) => {
    const { ctx, drawn } = recordingContext();
    const layer = text("nama_peserta", name, { maxWidth: 600, textAlign: "right", shrinkToFit });
    await drawCertificateLayers(
      ctx,
      { templateImageUrl: "x.png", textLayers: [layer], legacyAdjustments: false },
      2000,
      1414,
      { skipQr: true },
    );
    return drawn;
  };
  const px = (font?: string) => Number(/([\d.]+)px/.exec(String(font))?.[1]);

  it("sets a too-long text smaller on one line, within the box", async () => {
    const drawn = await drawName(true);
    expect(drawn).toHaveLength(1);
    const size = px(drawn[0].font);
    expect(size).toBeLessThan(40);
    // The fake context measures 0.55 em per character; the box is 600 × 2000/1500 = 800 px.
    expect(name.length * size * 0.55).toBeLessThanOrEqual(800);
  });

  it("wraps as before without it", async () => {
    expect((await drawName(false)).length).toBeGreaterThan(1);
  });
});

describe("single-ink printing", () => {
  const inked: RenderCertificateParams = {
    templateImageUrl: "x.png",
    legacyAdjustments: false,
    textLayers: [
      text("title", "SERTIFIKAT", { color: "#c8161e" }),
      text("result", "hasil BAIK", {
        yPercent: 0.6,
        richText: [
          { text: "hasil ", fontFamily: "Poppins", color: "#4a4a4a" },
          { text: "BAIK", fontFamily: "Poppins", fontWeight: "bold", color: "#c8161e" },
        ],
        hasInlineFormatting: true,
      }),
      text("motto", "in colour", { color: "#cf9541", yPercent: 0.8, keepColor: true }),
    ],
    lineLayers: [
      {
        id: "gold",
        xPercent: 0.3,
        yPercent: 0.5,
        widthPercent: 0.5,
        thickness: 2,
        color: "#cf9541",
        keepColor: true,
      },
      {
        id: "sign",
        xPercent: 0.7,
        yPercent: 0.9,
        widthPercent: 0.2,
        thickness: 3,
        color: "#333333",
      },
    ],
  };
  const drawInk = async (ink?: string) => {
    const { ctx, drawn } = recordingContext();
    await drawCertificateLayers(ctx, inked, 2000, 1414, { skipQr: true, mode: "print", ink });
    return drawn;
  };

  it("draws text, inline runs and lines in the ink, but keeps the colour of keepColor layers", async () => {
    const drawn = await drawInk("#000000");
    const fill = (match: (d: Drawn) => boolean) => drawn.filter(match).map((d) => d.fill);
    expect(fill((d) => d.text === "SERTIFIKAT")).toEqual(["#000000"]);
    expect(fill((d) => d.text === "hasil " || d.text === "BAIK")).toEqual(["#000000", "#000000"]);
    expect(fill((d) => d.text === "in colour")).toEqual(["#cf9541"]);
    expect(fill((d) => d.kind === "rect")).toEqual(["#cf9541", "#000000"]);
  });

  it("changes colours only: positions are the same as without ink", async () => {
    const plain = await drawInk();
    const inkedOut = await drawInk("#000000");
    const where = (list: Drawn[]) => list.map((d) => ({ ...d, fill: undefined }));
    expect(where(inkedOut)).toEqual(where(plain));
    expect(plain.find((d) => d.text === "SERTIFIKAT")?.fill).toBe("#c8161e");
  });
});

describe("vertical lines", () => {
  it("draws a rule with heightPercent downwards from its top, centred on x", async () => {
    const { ctx, drawn } = recordingContext();
    const vertical: RenderCertificateParams = {
      templateImageUrl: "back.png",
      legacyAdjustments: false,
      textLayers: [],
      lineLayers: [
        {
          id: "column",
          xPercent: 0.25,
          yPercent: 0.4,
          widthPercent: 0,
          heightPercent: 0.2,
          thickness: 3,
          color: "#000000",
        },
      ],
    };
    await drawCertificateLayers(ctx, vertical, 2000, 1414, { skipQr: true, mode: "full" });
    // 3 px at the 1500 reference = 4 px on a 2000 px wide image.
    expect(drawn).toEqual([
      { kind: "rect", x: 498, y: 565.6, width: 4, height: 282.8, fill: "#000000" },
    ]);
  });
});

describe("richText description layer in blanko print mode", () => {
  it("draws every inline span of a right-aligned richText description in print mode with monochrome ink", async () => {
    const { ctx, drawn } = recordingContext();
    const keteranganLayer = text(
      "keterangan",
      "Telah mengikuti Workshop Cyber Security dan Kunjungan Industri di PT Universal Big Data (UBIG)",
      {
        xPercent: 0.898081,
        yPercent: 0.560659,
        fontSize: 26.726,
        maxWidth: 858.59,
        lineHeight: 1.61875,
        textAlign: "right",
        color: "#000000",
        layer: "overlay",
        hasInlineFormatting: true,
        richText: [
          {
            text: "Telah mengikuti ",
            fontFamily: "Poppins",
            fontWeight: "normal",
            color: "#000000",
          },
          {
            text: "Workshop Cyber Security",
            fontFamily: "Poppins",
            fontWeight: "bold",
            color: "#000000",
          },
          { text: " dan ", fontFamily: "Poppins", fontWeight: "normal", color: "#000000" },
          {
            text: "Kunjungan Industri",
            fontFamily: "Poppins",
            fontWeight: "bold",
            color: "#000000",
          },
          {
            text: " di PT Universal Big Data (UBIG)",
            fontFamily: "Poppins",
            fontWeight: "normal",
            color: "#000000",
          },
        ],
      },
    );

    await drawCertificateLayers(
      ctx,
      { templateImageUrl: "blanko.png", legacyAdjustments: false, textLayers: [keteranganLayer] },
      2000,
      1414,
      { skipQr: true, mode: "print", ink: "#000000" },
    );

    // Group drawn spans by line Y and join wrapped lines with a space.
    const linesByY = new Map<number, string>();
    for (const item of drawn.filter((d) => d.kind === "text")) {
      linesByY.set(item.y, (linesByY.get(item.y) ?? "") + (item.text ?? ""));
    }
    const rendered = [...linesByY.values()].join(" ");
    expect(linesByY.size).toBeGreaterThanOrEqual(2);
    expect(rendered).toContain("Telah mengikuti");
    expect(rendered).toContain("Workshop Cyber Security");
    expect(rendered).toContain("Kunjungan Industri");
    expect(rendered).toContain("PT Universal Big Data (UBIG)");
    expect(drawn.every((d) => d.fill === "#000000")).toBe(true);
  });
});
