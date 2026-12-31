import { describe, expect, it } from "vitest";
import { computeLegacyMicroYAdjustment, drawRichText, drawWrappedText } from "./text-render";

/** A canvas stand-in: every character is 10 px wide, 20 px in a bold font. Records fillText. */
function fakeContext() {
  const drawn: { text: string; x: number; y: number; font: string }[] = [];
  const ctx = {
    font: "normal normal 10px Poppins",
    fillStyle: "#000000",
    textAlign: "left",
    textBaseline: "top",
    measureText(text: string) {
      const width = text.length * (/\bbold\b/.test(this.font) ? 20 : 10);
      return { width, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 };
    },
    fillText(text: string, x: number, y: number) {
      drawn.push({ text, x, y, font: this.font });
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, drawn };
}

const draw = (ctx: CanvasRenderingContext2D, maxWidth: number) =>
  drawRichText(
    ctx,
    [
      { text: "aa ", fontFamily: "Poppins" },
      { text: "bb", fontFamily: "Poppins", fontWeight: "bold" },
      { text: " c", fontFamily: "Poppins" },
    ],
    500,
    100,
    maxWidth,
    10,
    1,
    "right",
    1,
    "paragraph",
    undefined,
    false,
    0,
    "normal",
    "normal",
    false,
  );

describe("drawRichText wrapping", () => {
  it("measures a bold run in its bold font, so the line breaks where it is drawn too wide", () => {
    const { ctx, drawn } = fakeContext();
    // "aa bb" is 50 px in the base font but 70 px as drawn (bold "bb"): it must not fit in 65.
    const box = draw(ctx, 65);
    const lines = [...new Set(drawn.map((d) => d.y))];
    expect(lines).toHaveLength(2);
    expect(drawn.filter((d) => d.y === lines[0]).map((d) => d.text)).toEqual(["aa"]);
    expect(box.width).toBeLessThanOrEqual(65);
  });

  it("keeps the runs on one line when they fit, right aligned on x", () => {
    const { ctx, drawn } = fakeContext();
    const box = draw(ctx, 200);
    expect(new Set(drawn.map((d) => d.y)).size).toBe(1);
    // 30 + 40 + 20 = 90 px wide, ending at x = 500.
    expect(drawn[0].x).toBe(410);
    expect(box).toMatchObject({ x: 410, width: 90 });
  });
});

describe("computeLegacyMicroYAdjustment", () => {
  it("scales linearly by scaleFactor instead of scaleFactor^2", () => {
    const at1x = computeLegacyMicroYAdjustment("certificate_no", 18, 1, true, false);
    const at2x = computeLegacyMicroYAdjustment("certificate_no", 36, 2, true, false);
    expect(at2x).toBeCloseTo(at1x * 2, 5);
    expect(computeLegacyMicroYAdjustment("certificate_no", 36, 2, false, false)).toBe(0);
  });

  it("applies the same adjustment for generic 16-20px layers across scales", () => {
    const at1x = computeLegacyMicroYAdjustment("subtitle", 18, 1, true, false);
    const at3x = computeLegacyMicroYAdjustment("subtitle", 54, 3, true, false);
    expect(at1x).toBeCloseTo(7.2, 5);
    expect(at3x).toBeCloseTo(21.6, 5);
  });
});

describe("drawWrappedText letterSpacing", () => {
  it("wraps lines when letterSpacing pushes width past maxWidth", () => {
    const { ctx, drawn } = fakeContext();
    // "aa bb": 5 chars * 10px = 50px base, + 4 * 5px spacing = 70px > 60px -> must wrap!
    drawWrappedText(
      ctx,
      "aa bb",
      0,
      100,
      60,
      10,
      1,
      "left",
      "subtitle",
      undefined,
      false,
      5,
      1,
      false,
    );
    // Character-by-character drawing with letterSpacing: 2 distinct lines ("aa" then "bb").
    const lines = [...new Set(drawn.map((d) => d.y))];
    expect(lines).toHaveLength(2);
    expect(
      drawn
        .filter((d) => d.y === lines[0])
        .map((d) => d.text)
        .join(""),
    ).toBe("aa");
    expect(
      drawn
        .filter((d) => d.y === lines[1])
        .map((d) => d.text)
        .join(""),
    ).toBe("bb");
  });

  it("centers character-by-character drawing when textAlign is center with letterSpacing", () => {
    const { ctx, drawn } = fakeContext();
    // "AB": 2 chars * 10px = 20px base + 1 * 4px spacing = 24px total -> starts at 100 - 12 = 88.
    drawWrappedText(
      ctx,
      "AB",
      100,
      50,
      200,
      10,
      1,
      "center",
      "check_number",
      undefined,
      false,
      4,
      1,
      false,
    );
    expect(drawn.map((d) => ({ text: d.text, x: d.x }))).toEqual([
      { text: "A", x: 88 },
      { text: "B", x: 102 },
    ]);
  });
});
