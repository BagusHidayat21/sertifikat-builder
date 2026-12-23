import { describe, expect, it } from "vitest";
import { cleanSearchTerm, containsFilter, parsePage, parseSearchQuery } from "./service";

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

  it("allows a partial search for text with three letters or more", () => {
    expect(parseSearchQuery("Rina  Wulandari")).toEqual({
      kind: "text",
      term: "Rina Wulandari",
      partialAllowed: true,
    });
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

describe("cleanSearchTerm", () => {
  it("removes wildcards so they cannot widen the search", () => {
    expect(cleanSearchTerm("%a%")).toBe("a");
    expect(cleanSearchTerm("Rin_ Wul*ndari\\")).toBe("Rin Wulndari");
  });

  it("removes quotes that would end the quoted filter value", () => {
    expect(cleanSearchTerm('an"dika')).toBe("andika");
  });

  it("keeps the characters real names use", () => {
    expect(cleanSearchTerm("  D'Angelo,  Maria-José ")).toBe("D'Angelo, Maria-José");
  });

  it("caps the length", () => {
    expect(cleanSearchTerm("x".repeat(200))).toHaveLength(100);
  });
});

describe("containsFilter", () => {
  it("matches certificate numbers only (never recipient names)", () => {
    expect(containsFilter("andika")).toBe('certificate_no.ilike."%andika%"');
    expect(containsFilter("andika")).not.toContain("name.ilike");
  });

  it("keeps commas and brackets inside the quoted value", () => {
    expect(containsFilter("Putri, S.Kom (2)")).toBe('certificate_no.ilike."%Putri, S.Kom (2)%"');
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
