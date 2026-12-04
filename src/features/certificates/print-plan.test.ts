import { describe, expect, it } from "vitest";
import { inNumberOrder, printFileName, printPages } from "./print-plan";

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

describe("inNumberOrder", () => {
  it("orders by certificate number, comparing numbers as numbers", () => {
    const items = ["2610300010", "2610300002", "UBIG/9", "UBIG/10", "2610300001"].map((no) => ({
      certificate_no: no,
    }));
    expect(inNumberOrder(items).map((c) => c.certificate_no)).toEqual([
      "2610300001",
      "2610300002",
      "2610300010",
      "UBIG/9",
      "UBIG/10",
    ]);
  });

  it("does not change the list it is given", () => {
    const items = [{ certificate_no: "2" }, { certificate_no: "1" }];
    inNumberOrder(items);
    expect(items[0].certificate_no).toBe("2");
  });
});
