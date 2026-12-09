import { describe, expect, it } from "vitest";
import {
  applyPlainTextEdit,
  spliceRichText,
  toggleBoldInRange,
  toggleFontStyleInRange,
  type RichText,
} from "./rich-text";

describe("applyPlainTextEdit", () => {
  const sample: RichText = [
    { text: "Atas prestasinya sebagai ", fontWeight: "normal", fontFamily: "Poppins" },
    { text: "{predikat}", fontWeight: "bold", fontFamily: "Poppins" },
    { text: " dalam ", fontWeight: "normal", fontFamily: "Poppins" },
    { text: "Malang Raya 2026", fontWeight: "bold", fontFamily: "Poppins" },
  ];

  it("preserves all bold spans when editing normal text", () => {
    const next = applyPlainTextEdit(
      sample,
      "Atas prestasinya sebagai {predikat} pada Malang Raya 2026",
    );
    expect(next).toEqual([
      { text: "Atas prestasinya sebagai ", fontWeight: "normal", fontFamily: "Poppins" },
      { text: "{predikat}", fontWeight: "bold", fontFamily: "Poppins" },
      { text: " pada ", fontWeight: "normal", fontFamily: "Poppins" },
      { text: "Malang Raya 2026", fontWeight: "bold", fontFamily: "Poppins" },
    ]);
  });

  it("keeps bold formatting when replacing text inside a bold span", () => {
    const next = applyPlainTextEdit(
      sample,
      "Atas prestasinya sebagai {predikat} dalam {wilayah} 2026",
    );
    expect(next).toEqual([
      { text: "Atas prestasinya sebagai ", fontWeight: "normal", fontFamily: "Poppins" },
      { text: "{predikat}", fontWeight: "bold", fontFamily: "Poppins" },
      { text: " dalam ", fontWeight: "normal", fontFamily: "Poppins" },
      { text: "{wilayah} 2026", fontWeight: "bold", fontFamily: "Poppins" },
    ]);
  });

  it("inherits preceding span style when inserting inside repeated characters using caretAfter", () => {
    const spans: RichText = [
      { text: "a", fontWeight: "bold" },
      { text: "aa", fontWeight: "normal" },
    ];
    // User places caret after index 1 (bold "a") and types "a" -> caretAfter = 2
    const next = applyPlainTextEdit(spans, "aaaa", undefined, 2);
    expect(next).toEqual([
      { text: "aa", fontWeight: "bold" },
      { text: "aa", fontWeight: "normal" },
    ]);
  });

  it("returns one empty span with fallback style when all text is cleared", () => {
    const next = applyPlainTextEdit(sample, "", { fontWeight: "normal", fontFamily: "Poppins" });
    expect(next).toEqual([{ text: "", fontWeight: "normal", fontFamily: "Poppins" }]);
  });
});

describe("spliceRichText", () => {
  it("replaces a selected range cleanly without affecting surrounding spans", () => {
    const spans: RichText = [
      { text: "Hello ", fontWeight: "normal" },
      { text: "World", fontWeight: "bold" },
      { text: "!", fontWeight: "normal" },
    ];
    const next = spliceRichText(spans, 6, 11, "Certify");
    expect(next).toEqual([
      { text: "Hello ", fontWeight: "normal" },
      { text: "Certify", fontWeight: "bold" },
      { text: "!", fontWeight: "normal" },
    ]);
  });
});

describe("toggleBoldInRange & toggleFontStyleInRange", () => {
  it("toggles bold on and off on a selection", () => {
    const base: RichText = [{ text: "Hello World", fontWeight: "normal", fontFamily: "Poppins" }];
    const bolded = toggleBoldInRange(base, 6, 11, "normal");
    expect(bolded).toEqual([
      { text: "Hello ", fontWeight: "normal", fontFamily: "Poppins" },
      { text: "World", fontWeight: "bold", fontFamily: "Poppins" },
    ]);

    const unbolded = toggleBoldInRange(bolded, 6, 11, "normal");
    expect(unbolded).toEqual([
      { text: "Hello World", fontWeight: "normal", fontFamily: "Poppins" },
    ]);
  });

  it("makes mixed selection bold first before unbolding", () => {
    const mixed: RichText = [
      { text: "Hello ", fontWeight: "normal" },
      { text: "World", fontWeight: "bold" },
    ];
    const allBold = toggleBoldInRange(mixed, 0, 11, "normal");
    expect(allBold).toEqual([{ text: "Hello World", fontWeight: "bold" }]);
  });

  it("toggles italic and underline while preserving fontWeight", () => {
    const base: RichText = [{ text: "Hello World", fontWeight: "bold" }];
    const italic = toggleFontStyleInRange(base, 0, 5, "italic", "normal");
    expect(italic).toEqual([
      { text: "Hello", fontWeight: "bold", fontStyle: "italic" },
      { text: " World", fontWeight: "bold" },
    ]);

    const underline = toggleFontStyleInRange(italic, 6, 11, "underline", "normal");
    expect(underline).toEqual([
      { text: "Hello", fontWeight: "bold", fontStyle: "italic" },
      { text: " ", fontWeight: "bold" },
      { text: "World", fontWeight: "bold", fontStyle: "underline" },
    ]);
  });
});
