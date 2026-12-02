import { describe, expect, it } from "vitest";
import { nameFilterValue, parsePage, parseSearchQuery } from "./service";

describe("parseSearchQuery", () => {
  it("is empty for blank input", () => {
    expect(parseSearchQuery("   ")).toEqual({ kind: "empty" });
    expect(parseSearchQuery(null)).toEqual({ kind: "empty" });
  });

  it("recognises pasted check links, including numbers with slashes", () => {
    expect(parseSearchQuery("https://certify.example/cek/LPC/K3/2026/0141")).toEqual({
      kind: "checkLink",
      certificateNo: "LPC/K3/2026/0141",
    });
    expect(parseSearchQuery("cek/CERT-001")).toEqual({
      kind: "checkLink",
      certificateNo: "CERT-001",
    });
    expect(parseSearchQuery("https://certify.example/certificate/CERT-9")).toEqual({
      kind: "checkLink",
      certificateNo: "CERT-9",
    });
  });

  it("recognises short links", () => {
    expect(parseSearchQuery("https://certify.example/c/abc123xyz")).toEqual({
      kind: "shortLink",
      id: "abc123xyz",
    });
  });

  it("treats text with three letters or more as a name", () => {
    expect(parseSearchQuery("Rina  Wulandari")).toEqual({
      kind: "text",
      term: "Rina Wulandari",
      nameAllowed: true,
    });
    expect(parseSearchQuery("Ña é")).toMatchObject({ nameAllowed: true });
  });

  it("keeps something that looks like a number for an exact match only", () => {
    expect(parseSearchQuery("2026/01")).toEqual({
      kind: "text",
      term: "2026/01",
      nameAllowed: false,
    });
  });

  it("asks for more when there are too few letters and no digits", () => {
    expect(parseSearchQuery("ab")).toEqual({ kind: "tooShort", term: "ab" });
  });
});

describe("nameFilterValue", () => {
  it("removes wildcards so a name search is always an exact match", () => {
    expect(nameFilterValue("%a%")).toBe("a");
    expect(nameFilterValue("Rin_ Wul*ndari\\")).toBe("Rin Wulndari");
  });

  it("keeps the characters real names use", () => {
    expect(nameFilterValue("  D'Angelo,  Maria-José ")).toBe("D'Angelo, Maria-José");
  });

  it("caps the length", () => {
    expect(nameFilterValue("x".repeat(200))).toHaveLength(100);
  });
});

describe("parsePage", () => {
  it.each([
    [undefined, 1],
    ["2", 2],
    ["0", 1],
    ["-3", 1],
    ["abc", 1],
    ["1.5", 1],
    [["4", "5"], 4],
    ["99999", 1000],
  ])("%j gives %i", (raw, page) => {
    expect(parsePage(raw)).toBe(page);
  });
});
