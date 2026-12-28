import { describe, expect, it } from "vitest";
import { excelSerialToIso, isoFromParts, parseFlexibleIsoDate, toIsoDate } from "./parse-date";

describe("parse-date utilities", () => {
  it("validates calendar parts in isoFromParts", () => {
    expect(isoFromParts(2024, 2, 29)).toBe("2024-02-29");
    expect(isoFromParts(2025, 2, 29)).toBeNull();
    expect(isoFromParts(2026, 13, 1)).toBeNull();
  });

  it("parses Indonesian and ISO date strings in toIsoDate", () => {
    expect(toIsoDate("2026-10-23")).toBe("2026-10-23");
    expect(toIsoDate("23/10/2026")).toBe("2026-10-23");
    expect(toIsoDate("23.10.2026")).toBe("2026-10-23");
    expect(toIsoDate("23 Oktober 2026")).toBe("2026-10-23");
    expect(toIsoDate("10/23/2026")).toBeNull();
    expect(toIsoDate("not a date")).toBeNull();
  });

  it("converts Excel serial dates in excelSerialToIso", () => {
    expect(excelSerialToIso(44927)).toBe("2023-01-01");
    expect(excelSerialToIso(0)).toBeNull();
    expect(excelSerialToIso(-5)).toBeNull();
    expect(excelSerialToIso(Number.NaN)).toBeNull();
  });

  it("handles numbers, Dates, strings, and empties in parseFlexibleIsoDate", () => {
    expect(parseFlexibleIsoDate(44927)).toBe("2023-01-01");
    expect(parseFlexibleIsoDate(new Date("2024-06-15T00:00:00Z"))).toBe("2024-06-15");
    expect(parseFlexibleIsoDate("15/06/2024")).toBe("2024-06-15");
    expect(parseFlexibleIsoDate("15 Juni 2024")).toBe("2024-06-15");
    expect(parseFlexibleIsoDate(null)).toBe("");
    expect(parseFlexibleIsoDate("invalid")).toBe("");
  });
});
