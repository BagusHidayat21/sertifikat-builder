import { describe, expect, it } from "vitest";
import {
  buildCanvasFont,
  FIT_ELLIPSIS,
  fitSingleLineText,
  isRecipientNameLayer,
  measureTextWithSpacing,
  MIN_FIT_FONT_SIZE,
} from "./fit-text";

/** Proportional mock width: each glyph is `0.6 * fontSize` wide. */
const proportionalMeasure = (text: string, fontSize: number) => text.length * fontSize * 0.6;

describe("fitSingleLineText", () => {
  it("leaves normal names completely unchanged when they fit at initialFontSize", () => {
    const result = fitSingleLineText({
      text: "Rina Sari",
      maxWidth: 400,
      initialFontSize: 40,
      minFontSize: MIN_FIT_FONT_SIZE,
      measureWidth: proportionalMeasure,
    });
    expect(result).toEqual({
      text: "Rina Sari",
      fontSize: 40,
      shrunk: false,
      truncated: false,
    });
  });

  it("shrinks font size stepwise so a long name stays on one line without truncation", () => {
    const name = "MOHAMAD ALFIN RIDWAN";
    // At 40px: 20 * 40 * 0.6 = 480px > 360px. Exact fit is 360 / (20 * 0.6) = 30px.
    const result = fitSingleLineText({
      text: name,
      maxWidth: 360,
      initialFontSize: 40,
      minFontSize: MIN_FIT_FONT_SIZE,
      step: 0.5,
      measureWidth: proportionalMeasure,
    });
    expect(result.text).toBe(name);
    expect(result.fontSize).toBe(30);
    expect(result.shrunk).toBe(true);
    expect(result.truncated).toBe(false);
    expect(proportionalMeasure(result.text, result.fontSize)).toBeLessThanOrEqual(360);
  });

  it("clamps at minFontSize and truncates with ellipsis when text still overflows", () => {
    const veryLongName = "PROFESOR DOKTOR MUHAMMAD ABDURRAHMAN AL-KHWARIZMI WIJAYAKUSUMA";
    // At minFontSize 12: 62 * 12 * 0.6 = 446.4px > 180px.
    const result = fitSingleLineText({
      text: veryLongName,
      maxWidth: 180,
      initialFontSize: 36,
      minFontSize: 12,
      measureWidth: proportionalMeasure,
    });
    expect(result.fontSize).toBe(12);
    expect(result.shrunk).toBe(true);
    expect(result.truncated).toBe(true);
    expect(result.text.endsWith(FIT_ELLIPSIS)).toBe(true);
    expect(proportionalMeasure(result.text, result.fontSize)).toBeLessThanOrEqual(180);
  });

  it("never enlarges text when template initialFontSize is already smaller than minFontSize", () => {
    const result = fitSingleLineText({
      text: "EXTREMELY LONG RECIPIENT NAME THAT CANNOT FIT",
      maxWidth: 80,
      initialFontSize: 10,
      minFontSize: 12,
      measureWidth: proportionalMeasure,
    });
    expect(result.fontSize).toBe(10);
    expect(result.truncated).toBe(true);
    expect(result.text.endsWith(FIT_ELLIPSIS)).toBe(true);
  });

  it("measures using actual canvas font and letterSpacing via measureTextWithSpacing", () => {
    let lastFont = "";
    const fakeCtx = {
      font: "",
      measureText(text: string) {
        lastFont = this.font;
        const sizeMatch = /(\d+(?:\.\d+)?)px/.exec(this.font);
        const size = sizeMatch ? Number(sizeMatch[1]) : 16;
        const factor = this.font.includes("bold") ? 0.7 : 0.55;
        return { width: text.length * size * factor } as TextMetrics;
      },
    };
    const font = buildCanvasFont("normal", "bold", 32, "Open Sans");
    const width = measureTextWithSpacing(fakeCtx, "ABCD", font, 2);
    expect(lastFont).toBe("normal bold 32px Open Sans");
    expect(width).toBeCloseTo(4 * 32 * 0.7 + 3 * 2, 5);
  });
});

describe("isRecipientNameLayer", () => {
  it("recognizes standard name layer ids and variable references on front or score sides", () => {
    expect(isRecipientNameLayer({ id: "name" })).toBe(true);
    expect(isRecipientNameLayer({ id: "nama" })).toBe(true);
    expect(isRecipientNameLayer({ id: "nama_peserta" })).toBe(true);
    expect(
      isRecipientNameLayer({ id: "header_person", defaultText: "Peserta: {nama_kapital}" }),
    ).toBe(true);
    expect(isRecipientNameLayer({ id: "certificate_no", defaultText: "{certificate_no}" })).toBe(
      false,
    );
  });
});
