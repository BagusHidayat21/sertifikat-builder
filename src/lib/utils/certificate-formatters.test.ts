import { describe, expect, it } from "vitest";
import {
  excelDateToISO,
  formatDateString,
  formatNilaiPrestasi,
  getPredikat,
} from "./certificate-formatters";

describe("getPredikat / formatNilaiPrestasi", () => {
  it("maps scores to labels", () => {
    expect(getPredikat(95)).toBe("Sangat Baik");
    expect(getPredikat(80)).toBe("Baik");
    expect(getPredikat(50)).toBe("Kurang Baik");
    expect(getPredikat(120)).toBe("Tidak Valid");
  });

  it("formats a score with its label and passes text through", () => {
    expect(formatNilaiPrestasi("85")).toBe("85 (Baik)");
    expect(formatNilaiPrestasi("95.5")).toBe("95.5 (Sangat Baik)");
    expect(formatNilaiPrestasi("")).toBe("");
    expect(formatNilaiPrestasi("Lulus")).toBe("Lulus");
  });
});

describe("formatDateString", () => {
  it.each([
    ["dd-mm-yyyy", "15-01-2024"],
    ["yyyy/mm/dd", "2024/01/15"],
    ["dd-indonesian-yyyy", "15 Januari 2024"],
    ["unknown-format", "2024-01-15"],
  ])("%s", (fmt, expected) => {
    expect(formatDateString("2024-01-15", fmt)).toBe(expected);
  });

  it("returns invalid input unchanged", () => {
    expect(formatDateString("", "dd-mm-yyyy")).toBe("");
    expect(formatDateString("not a date", "dd-mm-yyyy")).toBe("not a date");
  });
});

describe("excelDateToISO", () => {
  it("converts Excel serial dates", () => {
    expect(excelDateToISO(44927)).toBe("2023-01-01");
  });

  it("normalises date strings and empties", () => {
    expect(excelDateToISO("2024-01-15")).toBe("2024-01-15");
    expect(excelDateToISO(null)).toBe("");
    expect(excelDateToISO("")).toBe("");
  });
});
