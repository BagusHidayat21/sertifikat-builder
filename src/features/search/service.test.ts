import { describe, expect, it } from "vitest";
import { parsePage, parseSearchQuery, sanitizeSearchTerm } from "./service";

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

  it("allows a partial search from three letters", () => {
    expect(parseSearchQuery("Rina")).toEqual({ kind: "text", term: "Rina", partialAllowed: true });
    expect(parseSearchQuery("Ña é")).toMatchObject({ partialAllowed: true });
  });

  it("keeps something that looks like a number for an exact match only", () => {
    expect(parseSearchQuery("2026/01")).toEqual({
      kind: "text",
      term: "2026/01",
      partialAllowed: false,
    });
  });

  it("asks for more when there are too few letters and no digits", () => {
    expect(parseSearchQuery("ab")).toEqual({ kind: "tooShort", term: "ab" });
  });
});

describe("sanitizeSearchTerm", () => {
  it("removes filter syntax and wildcards", () => {
    expect(sanitizeSearchTerm("a%b_c*d,e(f)g\"h'i\\j")).toBe("a b c d e f g h i j");
  });

  it("collapses spaces and caps the length", () => {
    expect(sanitizeSearchTerm("  Rina   Wulandari ")).toBe("Rina Wulandari");
    expect(sanitizeSearchTerm("x".repeat(200))).toHaveLength(100);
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
