import { describe, expect, it } from "vitest";
import type { TextLayerConfig } from "@/types/template-layout";
import {
  autoMapColumns,
  calculateSimilarity,
  levenshteinDistance,
  mergeExcelData,
  normalizeString,
  transformExcelRow,
  validateMapping,
} from "./excel-mapping";

function layer(id: string, extra: Partial<TextLayerConfig> = {}): TextLayerConfig {
  return {
    id,
    x: 0,
    y: 0,
    xPercent: 0,
    yPercent: 0,
    fontSize: 12,
    color: "#000",
    fontWeight: "normal",
    fontFamily: "Arial",
    ...extra,
  };
}

describe("string similarity", () => {
  it("normalises case, spaces, underscores and dashes", () => {
    expect(normalizeString(" Nama_Peserta-1 ")).toBe("namapeserta1");
  });

  it("computes the edit distance", () => {
    expect(levenshteinDistance("kitten", "sitting")).toBe(3);
    expect(levenshteinDistance("", "abc")).toBe(3);
  });

  it("scores identical normalised strings as 1", () => {
    expect(calculateSimilarity("certificate_no", "Certificate No")).toBe(1);
  });
});

describe("autoMapColumns", () => {
  it("maps layers to the closest Excel column, using each column once", () => {
    const mapping = autoMapColumns(
      ["Name", "Certificate No", "Unrelated"],
      [layer("name"), layer("certificate_no")],
    );
    expect(mapping).toEqual({ name: "Name", certificate_no: "Certificate No" });
  });

  it("skips default-text and date layers", () => {
    const mapping = autoMapColumns(
      ["issue_date", "title"],
      [layer("issue_date"), layer("title", { useDefaultText: true })],
    );
    expect(mapping).toEqual({});
  });
});

describe("validateMapping", () => {
  it("lists required layers without a column", () => {
    expect(validateMapping({ name: "Name" }, [layer("name"), layer("score")])).toEqual({
      valid: false,
      missing: ["score"],
    });
  });
});

describe("row transforms", () => {
  it("copies mapped columns onto layer ids", () => {
    expect(transformExcelRow({ Name: "Budi" }, { name: "Name" })).toEqual({
      Name: "Budi",
      name: "Budi",
    });
  });

  it("merges main and score sheets by row index, up to the shorter sheet", () => {
    const merged = mergeExcelData(
      [{ Name: "Budi" }, { Name: "Sari" }],
      [{ Nilai: 90 }],
      { name: "Name" },
      { score: "Nilai" },
    );
    expect(merged).toEqual([{ Name: "Budi", name: "Budi", score: 90 }]);
  });
});
