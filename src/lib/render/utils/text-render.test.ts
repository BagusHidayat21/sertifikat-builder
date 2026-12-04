import { describe, expect, it } from "vitest";
import { drawRichText } from "./text-render";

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
