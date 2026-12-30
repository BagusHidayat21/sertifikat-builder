import { describe, expect, it, vi } from "vitest";
import type { IssueGenerateParams } from "./types";

vi.mock("@/lib/supabase/client", () => ({ supabaseClient: {} }));

const { buildVerifyUrl, formatNumberPattern, randomCode } = await import("./numbering");
const { prepareExcelRows } = await import("./generation/validate-excel-rows");

describe("randomCode", () => {
  it("produces unambiguous uppercase codes of requested length", () => {
    const code = randomCode(10);
    expect(code).toHaveLength(10);
    expect(code).toMatch(/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]+$/);
  });

  it("clamps length between 1 and 64", () => {
    expect(randomCode(0)).toHaveLength(1);
    expect(randomCode(99)).toHaveLength(64);
  });
});

describe("formatNumberPattern", () => {
  it("expands sequence, date tokens, and random codes", () => {
    expect(formatNumberPattern("SERKOM/{YYYY}/{MM}/{DD}/{SEQ:3}", 7, "2026-12-30")).toBe(
      "SERKOM/2026/12/30/007",
    );
    expect(formatNumberPattern("{YY}-{RAND:8}", 1, "2026-12-30")).toMatch(
      /^26-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/,
    );
  });
});

describe("buildVerifyUrl", () => {
  it("emits canonical /verify/ URLs and encodes special characters while preserving slashes", () => {
    expect(buildVerifyUrl("VSDFFESZV3")).toMatch(/\/verify\/VSDFFESZV3$/);
    expect(buildVerifyUrl("SERKOM/UBIG/001")).toMatch(/\/verify\/SERKOM\/UBIG\/001$/);
    expect(buildVerifyUrl("A B#1")).toMatch(/\/verify\/A%20B%231$/);
  });
});

describe("prepareExcelRows duplicate manual certificate_no detection", () => {
  const t = (key: string) => key;

  it("flags duplicate certificate_no entries within the same Excel upload", () => {
    const params = {
      dataSource: "excel",
      dateFormat: "dd-mm-yyyy",
      excelData: [
        { name: "Andi", certificate_no: "001/SK/2026", issue_date: "2026-12-30" },
        { name: "Budi", certificate_no: "002/SK/2026", issue_date: "2026-12-30" },
        { name: "Citra", certificate_no: "001/SK/2026", issue_date: "2026-12-30" },
      ],
    } as unknown as IssueGenerateParams;

    const result = prepareExcelRows(params, t);
    expect(result.valid).toHaveLength(2);
    expect(result.problems).toEqual(["certGenerate.rowDuplicateNumber"]);
  });

  it("allows rows without manual certificate_no", () => {
    const params = {
      dataSource: "excel",
      dateFormat: "dd-mm-yyyy",
      excelData: [
        { name: "Andi", issue_date: "2026-12-30" },
        { name: "Budi", issue_date: "2026-12-30" },
      ],
    } as unknown as IssueGenerateParams;

    const result = prepareExcelRows(params, t);
    expect(result.valid).toHaveLength(2);
    expect(result.problems).toEqual([]);
  });
});
