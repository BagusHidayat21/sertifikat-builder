import { describe, expect, it } from "vitest";
import {
  getPageNumbers,
  PAGE_SIZE,
  pageCount,
  pageRange,
  readListParams,
  withParams,
} from "./list-params";

describe("readListParams", () => {
  it("returns defaults for empty or malformed params", () => {
    expect(readListParams({})).toEqual({ q: "", page: 1, perPage: PAGE_SIZE });
    expect(readListParams({ page: "-5", perPage: "17" })).toEqual({
      q: "",
      page: 1,
      perPage: PAGE_SIZE,
    });
    expect(readListParams({ page: "abc", perPage: "nope" })).toEqual({
      q: "",
      page: 1,
      perPage: PAGE_SIZE,
    });
  });

  it("reads valid q, page, perPage, and array values with bounds", () => {
    expect(readListParams({ q: ["  Budi  ", "other"], page: ["3"], perPage: ["50"] })).toEqual({
      q: "Budi",
      page: 3,
      perPage: 50,
    });
    expect(readListParams({ page: "999999", perPage: "100", q: "a".repeat(150) })).toEqual({
      q: "a".repeat(100),
      page: 10_000,
      perPage: 100,
    });
    expect(readListParams({ perPage: "10" }).perPage).toBe(10);
    expect(readListParams({ perPage: "25" }).perPage).toBe(25);
  });
});

describe("pageRange & pageCount", () => {
  it("computes inclusive Supabase ranges and page counts with custom sizes", () => {
    expect(pageRange(1)).toEqual({ from: 0, to: PAGE_SIZE - 1 });
    expect(pageRange(2, 10)).toEqual({ from: 10, to: 19 });
    expect(pageRange(3, 50)).toEqual({ from: 100, to: 149 });
    expect(pageCount(0, 10)).toBe(1);
    expect(pageCount(101, 25)).toBe(5);
    expect(pageCount(100, 100)).toBe(1);
  });
});

describe("withParams", () => {
  it("omits page=1 and default perPage while keeping non-default perPage and filters", () => {
    expect(withParams({ q: "andi", status: "valid" }, { page: 1, perPage: PAGE_SIZE })).toBe(
      "?q=andi&status=valid",
    );
    expect(withParams({ q: "andi" }, { page: 3, perPage: 50 })).toBe("?q=andi&page=3&perPage=50");
    expect(withParams({ perPage: "50", template: "t1" }, { page: 1 })).toBe(
      "?perPage=50&template=t1",
    );
    expect(withParams({}, { page: 1, perPage: PAGE_SIZE })).toBe("");
  });
});

describe("getPageNumbers", () => {
  it("returns all pages when totalPages <= 7", () => {
    expect(getPageNumbers(1, 1)).toEqual([1]);
    expect(getPageNumbers(3, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(getPageNumbers(7, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("shows ellipsis only when more than 1 page is omitted", () => {
    expect(getPageNumbers(1, 20)).toEqual([1, 2, "ellipsis", 20]);
    expect(getPageNumbers(3, 20)).toEqual([1, 2, 3, 4, "ellipsis", 20]);
    expect(getPageNumbers(4, 20)).toEqual([1, 2, 3, 4, 5, "ellipsis", 20]);
    expect(getPageNumbers(10, 20)).toEqual([1, "ellipsis", 9, 10, 11, "ellipsis", 20]);
    expect(getPageNumbers(17, 20)).toEqual([1, "ellipsis", 16, 17, 18, 19, 20]);
    expect(getPageNumbers(20, 20)).toEqual([1, "ellipsis", 19, 20]);
  });
});
