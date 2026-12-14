import { describe, expect, it } from "vitest";
import type { QuickGenerateParams } from "./components/generate/QuickGenerateModal";
import { buildRetryGenerateParams, suggestBatchNameFromFilename } from "./issue-retry";

describe("suggestBatchNameFromFilename", () => {
  it("strips spreadsheet extensions and normalizes separators", () => {
    expect(suggestBatchNameFromFilename("peserta_serkom-smkn4_2026.xlsx")).toBe(
      "peserta serkom smkn4 2026",
    );
    expect(suggestBatchNameFromFilename("  Daftar__PKL--Batch 2.CSV  ")).toBe("Daftar PKL Batch 2");
    expect(suggestBatchNameFromFilename("data.xls")).toBe("data");
  });

  it("caps long filenames to 120 characters", () => {
    const longName = `${"a".repeat(150)}.xlsx`;
    expect(suggestBatchNameFromFilename(longName).length).toBe(120);
  });

  it("returns empty string for blank filenames", () => {
    expect(suggestBatchNameFromFilename("   ")).toBe("");
    expect(suggestBatchNameFromFilename(".xlsx")).toBe("");
  });
});

describe("buildRetryGenerateParams", () => {
  const baseParams = {
    template: {} as QuickGenerateParams["template"],
    certificateData: { issue_date: "2026-12-14" },
  } as QuickGenerateParams;

  it("slices excelData to only deduplicated valid failed indices", () => {
    const previous: QuickGenerateParams = {
      ...baseParams,
      excelData: [{ name: "A" }, { name: "B" }, { name: "C" }, { name: "D" }],
    };

    const retry = buildRetryGenerateParams(previous, [3, 1, 1, undefined, 99]);
    expect(retry).not.toBeNull();
    expect(retry?.total).toBe(2);
    expect(retry?.params.excelData).toEqual([{ name: "B" }, { name: "D" }]);
  });

  it("slices members to only failed indices", () => {
    const previous: QuickGenerateParams = {
      ...baseParams,
      members: [
        { id: "1", name: "Alice" },
        { id: "2", name: "Bob" },
        { id: "3", name: "Cara" },
      ] as QuickGenerateParams["members"],
    };

    const retry = buildRetryGenerateParams(previous, [2, 0]);
    expect(retry).not.toBeNull();
    expect(retry?.total).toBe(2);
    expect(retry?.params.members?.map((m) => m.name)).toEqual(["Alice", "Cara"]);
  });

  it("returns null when there are no valid failed indices", () => {
    const previous: QuickGenerateParams = {
      ...baseParams,
      excelData: [{ name: "A" }],
    };
    expect(buildRetryGenerateParams(previous, [])).toBeNull();
    expect(buildRetryGenerateParams(previous, [undefined, -1, 5])).toBeNull();
  });
});
