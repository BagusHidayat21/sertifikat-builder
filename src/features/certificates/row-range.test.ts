import { describe, expect, it } from "vitest";
import { ALL_ROWS, rowSpan, rowsIn } from "./row-range";

const range = (from: string, to: string) => ({ all: false, from, to });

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

describe("rowsIn", () => {
  it("slices the chosen rows", () => {
    const rows = ["a", "b", "c", "d", "e"];
    expect(rowsIn(rows, { start: 2, end: 4 })).toEqual(["b", "c", "d"]);
    expect(rowsIn(rows, null)).toEqual([]);
  });
});
