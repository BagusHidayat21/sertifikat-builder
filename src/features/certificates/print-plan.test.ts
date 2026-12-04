import { describe, expect, it } from "vitest";
import { printFileName, printPages } from "./print-plan";

const batch = [
  { certificateId: "a", hasBack: true },
  { certificateId: "b", hasBack: true },
  { certificateId: "c", hasBack: false },
];

describe("printPages", () => {
  it("gives one page per certificate for the front only", () => {
    const pages = printPages(batch, "front");
    expect(pages).toHaveLength(batch.length);
    expect(pages.map((p) => p.certificateId)).toEqual(["a", "b", "c"]);
    expect(pages.every((p) => p.side === "certificate")).toBe(true);
  });

  it("puts each score page right after its front when both sides are printed", () => {
    expect(printPages(batch, "both")).toEqual([
      { certificateId: "a", side: "certificate" },
      { certificateId: "a", side: "score" },
      { certificateId: "b", side: "certificate" },
      { certificateId: "b", side: "score" },
      { certificateId: "c", side: "certificate" },
    ]);
  });

  it("makes nothing from nothing", () => {
    expect(printPages([], "both")).toEqual([]);
  });
});

describe("printFileName", () => {
  it("keeps numbers readable and drops unsafe characters", () => {
    expect(printFileName("2610300001")).toBe("cetak-2610300001.pdf");
    expect(printFileName("SERKOM/UBIG/JC/001/2026")).toBe("cetak-SERKOM-UBIG-JC-001-2026.pdf");
    expect(printFileName("../../etc")).toBe("cetak-..-..-etc.pdf");
    expect(printFileName("  ")).toBe("cetak-sertifikat.pdf");
  });
});
