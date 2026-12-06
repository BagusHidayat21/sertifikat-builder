import { describe, expect, it } from "vitest";
import {
  ALL_ROWS,
  checkRows,
  formatRowSelection,
  parseRowSelection,
  resolveRowSelection,
  type RowRange,
  rowsAt,
  rowsIn,
  rowSpan,
} from "./row-range";

const range = (from: string, to: string): RowRange => ({ mode: "range", from, to, pick: "" });
const pick = (text: string): RowRange => ({ mode: "pick", from: "", to: "", pick: text });

describe("rowSpan", () => {
  it("takes every row when all is chosen", () => {
    expect(rowSpan(ALL_ROWS, 100)).toEqual({ start: 1, end: 100 });
  });

  it("takes a run of rows, both ends included", () => {
    expect(rowSpan(range("50", "52"), 100)).toEqual({ start: 50, end: 52 });
    expect(rowSpan(range(" 7 ", "7"), 100)).toEqual({ start: 7, end: 7 });
  });

  it("refuses empty, reversed, fractional and out-of-bounds runs", () => {
    expect(rowSpan(range("", "5"), 100)).toBeNull();
    expect(rowSpan(range("10", "9"), 100)).toBeNull();
    expect(rowSpan(range("1.5", "3"), 100)).toBeNull();
    expect(rowSpan(range("0", "3"), 100)).toBeNull();
    expect(rowSpan(range("99", "101"), 100)).toBeNull();
  });

  it("picks nothing from an empty sheet", () => {
    expect(rowSpan(ALL_ROWS, 0)).toBeNull();
  });
});

describe("parseRowSelection", () => {
  it("parses specific comma-separated row numbers", () => {
    expect(parseRowSelection("7, 10", 20)).toEqual({
      ok: true,
      indices: [7, 10],
      hadDuplicates: false,
    });
  });

  it("parses mixed ranges and single numbers in sorted order", () => {
    expect(parseRowSelection("1-3, 7, 10", 20)).toEqual({
      ok: true,
      indices: [1, 2, 3, 7, 10],
      hadDuplicates: false,
    });
    expect(parseRowSelection("10, 1 - 3, 7", 20)).toEqual({
      ok: true,
      indices: [1, 2, 3, 7, 10],
      hadDuplicates: false,
    });
  });

  it("normalizes duplicate numbers and overlapping ranges", () => {
    expect(parseRowSelection("7, 10, 7, 9-11", 20)).toEqual({
      ok: true,
      indices: [7, 9, 10, 11],
      hadDuplicates: true,
    });
  });

  it("reports clear errors for empty, invalid, reversed, and out-of-bounds input", () => {
    expect(parseRowSelection("   ", 20)).toEqual({ ok: false, error: { code: "empty" } });
    expect(parseRowSelection("7, abc", 20)).toEqual({
      ok: false,
      error: { code: "invalidToken", token: "abc" },
    });
    expect(parseRowSelection("1, , 3", 20)).toEqual({
      ok: false,
      error: { code: "invalidToken", token: " " },
    });
    expect(parseRowSelection("5-2", 20)).toEqual({
      ok: false,
      error: { code: "reversedRange", token: "5-2" },
    });
    expect(parseRowSelection("0, 5", 20)).toEqual({
      ok: false,
      error: { code: "outOfBounds", value: 0, total: 20 },
    });
    expect(parseRowSelection("1-25", 20)).toEqual({
      ok: false,
      error: { code: "outOfBounds", value: 25, total: 20 },
    });
  });
});

describe("formatRowSelection", () => {
  it("formats sorted indices into compact range + list notation", () => {
    expect(formatRowSelection([1, 2, 3, 7, 10])).toBe("1-3, 7, 10");
    expect(formatRowSelection([10, 7, 7])).toBe("7, 10");
    expect(formatRowSelection([4, 5])).toBe("4, 5");
    expect(formatRowSelection([])).toBe("");
  });
});

describe("resolveRowSelection & rowsAt & rowsIn", () => {
  it("resolves all, range, and pick modes uniformly", () => {
    expect(resolveRowSelection(ALL_ROWS, 3)).toEqual({
      ok: true,
      indices: [1, 2, 3],
      hadDuplicates: false,
    });
    expect(resolveRowSelection(range("2", "3"), 5)).toEqual({
      ok: true,
      indices: [2, 3],
      hadDuplicates: false,
    });
    expect(resolveRowSelection(pick("2, 5"), 5)).toEqual({
      ok: true,
      indices: [2, 5],
      hadDuplicates: false,
    });
  });

  it("extracts rows with rowsIn and rowsAt", () => {
    const rows = ["a", "b", "c", "d", "e"];
    expect(rowsIn(rows, { start: 2, end: 4 })).toEqual(["b", "c", "d"]);
    expect(rowsIn(rows, null)).toEqual([]);
    expect(rowsAt(rows, [2, 5])).toEqual(["b", "e"]);
    expect(rowsAt(rows, null)).toEqual([]);
  });

  it("reports exact spreadsheet row numbers when checking non-contiguous picks", () => {
    const selected = [{ Nama: "Andi" }, { Nama: "" }];
    const problems = checkRows(
      selected,
      { name: "Nama" },
      [{ id: "name", label: "Nama", required: true }],
      2,
      [7, 10],
    );
    // Data row 10 in a sheet with header row 1 is Excel row 11.
    expect(problems).toEqual([{ row: 11, message: "nameEmpty" }]);
  });
});
