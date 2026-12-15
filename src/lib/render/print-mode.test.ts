import { describe, expect, it } from "vitest";
import {
  A4,
  canDownloadPrint,
  isDrawnIn,
  MAX_PRINT_OFFSET_MM,
  mmToPt,
  pageGeometry,
  pageSizeOf,
  printLayerOf,
  resolvePrintSettings,
} from "./print-mode";

describe("printLayerOf", () => {
  it("keeps the layer's own choice", () => {
    expect(printLayerOf({ layer: "preprinted" }, "text")).toBe("preprinted");
    expect(printLayerOf({ layer: "overlay", type: "logo" }, "photo")).toBe("overlay");
  });

  it("prints text, QR codes, lines and recipient photos by default", () => {
    expect(printLayerOf({}, "text")).toBe("overlay");
    expect(printLayerOf({}, "qr")).toBe("overlay");
    expect(printLayerOf({}, "line")).toBe("overlay");
    expect(printLayerOf({ type: "photo" }, "photo")).toBe("overlay");
  });

  it("omits logos, decorations and digital signatures from the print version by default", () => {
    expect(printLayerOf({ type: "logo" }, "photo")).toBe("preprinted");
    expect(printLayerOf({ type: "decoration" }, "photo")).toBe("preprinted");
    expect(printLayerOf({ type: "signature" }, "photo")).toBe("preprinted");
  });
});

describe("isDrawnIn", () => {
  it("draws everything in the full version and only the overlay in the print version", () => {
    expect(isDrawnIn("full", "preprinted")).toBe(true);
    expect(isDrawnIn("full", "overlay")).toBe(true);
    expect(isDrawnIn("print", "overlay")).toBe(true);
    expect(isDrawnIn("print", "preprinted")).toBe(false);
  });
});

describe("resolvePrintSettings", () => {
  it("defaults to original colors, no offset and a pre-printed design on both sides", () => {
    expect(resolvePrintSettings(undefined)).toEqual({
      forceMonochrome: false,
      offsetXMm: 0,
      offsetYMm: 0,
      background: { certificate: "preprinted", score: "preprinted" },
    });
  });

  it("keeps the template's choices and caps the offset", () => {
    const settings = resolvePrintSettings({
      forceMonochrome: true,
      offsetXMm: 1.5,
      offsetYMm: -99,
      background: { score: "overlay" },
    });
    expect(settings.forceMonochrome).toBe(true);
    expect(settings.offsetXMm).toBe(1.5);
    expect(settings.offsetYMm).toBe(-MAX_PRINT_OFFSET_MM);
    expect(settings.background).toEqual({ certificate: "preprinted", score: "overlay" });
  });

  it("ignores an offset that is not a number", () => {
    expect(resolvePrintSettings({ offsetXMm: Number.NaN }).offsetXMm).toBe(0);
  });
});

describe("pageSizeOf", () => {
  it("uses the layout's paper size", () => {
    expect(pageSizeOf({ page: { widthMm: 330, heightMm: 215 } }, 2000, 1414)).toEqual({
      widthMm: 330,
      heightMm: 215,
    });
  });

  it("falls back to A4 turned like the image", () => {
    expect(pageSizeOf(null, 2000, 1414)).toEqual(A4);
    expect(pageSizeOf(null, 1414, 2000)).toEqual({ widthMm: 210, heightMm: 297 });
  });
});

describe("pageGeometry", () => {
  it("maps the template image onto the page in points", () => {
    const geo = pageGeometry(A4, 2000, 1414);
    expect(geo.pageW).toBeCloseTo(841.89, 2);
    expect(geo.pageH).toBeCloseTo(595.28, 2);
    expect(geo.sx * 2000).toBeCloseTo(mmToPt(297), 6);
  });
});

describe("canDownloadPrint", () => {
  it("allows owners and managers only", () => {
    expect(canDownloadPrint("owner")).toBe(true);
    expect(canDownloadPrint("manager")).toBe(true);
    expect(canDownloadPrint("staff")).toBe(false);
    expect(canDownloadPrint(null)).toBe(false);
    expect(canDownloadPrint("public")).toBe(false);
  });
});
