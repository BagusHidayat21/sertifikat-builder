import { describe, expect, it } from "vitest";
import { applyTextTransform, applyTextTransformToRichText } from "./text-case";

describe("applyTextTransform", () => {
  it("returns original text when transform is none or undefined", () => {
    expect(applyTextTransform("Dr. Budi Santoso, S.Kom.", undefined)).toBe(
      "Dr. Budi Santoso, S.Kom.",
    );
    expect(applyTextTransform("Dr. Budi Santoso, S.Kom.", "none")).toBe("Dr. Budi Santoso, S.Kom.");
  });

  it("transforms uppercase and lowercase cleanly", () => {
    expect(applyTextTransform("Budi Santoso", "uppercase")).toBe("BUDI SANTOSO");
    expect(applyTextTransform("BUDI SANTOSO", "lowercase")).toBe("budi santoso");
  });

  it("transforms Title Case (capitalize) even from ALL CAPS input", () => {
    expect(applyTextTransform("BUDI SANTOSO", "capitalize")).toBe("Budi Santoso");
    expect(applyTextTransform("peserta pelatihan/magang al-farabi", "capitalize")).toBe(
      "Peserta Pelatihan/Magang Al-Farabi",
    );
  });

  it("transforms Sentence case across multiple sentences and newlines", () => {
    expect(
      applyTextTransform(
        "PENGHARGAAN DIBERIKAN KEPADA PESERTA. SEMOGA BERMANFAAT!\nTERIMA KASIH.",
        "sentence",
      ),
    ).toBe("Penghargaan diberikan kepada peserta. Semoga bermanfaat!\nTerima kasih.");
  });

  it("preserves {variable} placeholders when preservePlaceholders is enabled", () => {
    expect(
      applyTextTransform("Diberikan kepada {name} pada {issue_date}", "uppercase", {
        preservePlaceholders: true,
      }),
    ).toBe("DIBERIKAN KEPADA {name} PADA {issue_date}");

    expect(
      applyTextTransform("DIBERIKAN KEPADA {name}. SELAMAT!", "sentence", {
        preservePlaceholders: true,
      }),
    ).toBe("Diberikan kepada {name}. Selamat!");
  });
});

describe("applyTextTransformToRichText", () => {
  it("tracks sentence boundaries across inline-formatted spans", () => {
    const rich = [
      { text: "DIBERIKAN KEPADA " },
      { text: "BUDI SANTOSO", fontWeight: "bold" },
      { text: ". SELAMAT!" },
    ];
    const result = applyTextTransformToRichText(rich, "sentence");
    expect(result.map((s) => s.text)).toEqual(["Diberikan kepada ", "budi santoso", ". Selamat!"]);
    expect(result[1].fontWeight).toBe("bold");
  });

  it("honors per-span textTransform overrides mixed with layer default", () => {
    const rich = [
      { text: "Diberikan kepada ", textTransform: "sentence" as const },
      { text: "budi santoso", fontWeight: "bold", textTransform: "uppercase" as const },
      { text: " atas kontribusinya", textTransform: "lowercase" as const },
    ];
    const result = applyTextTransformToRichText(rich, "none");
    expect(result.map((s) => s.text)).toEqual([
      "Diberikan kepada ",
      "BUDI SANTOSO",
      " atas kontribusinya",
    ]);
  });
});
