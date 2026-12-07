import { describe, expect, it } from "vitest";
import { groupCertificatesByBatch, groupIssueBatches } from "./issue-batches";

const row = (
  templateId: string | null,
  createdAt: string,
  issueDate = "2026-12-01",
  batchName: string | null = null,
) => ({
  templateId,
  issueDate,
  createdAt,
  batchName,
});

describe("groupIssueBatches", () => {
  it("keeps unnamed certificates of one run together", () => {
    const batches = groupIssueBatches([
      row("a", "2026-12-01T10:05:00Z"),
      row("a", "2026-12-01T10:04:00Z"),
      row("a", "2026-12-01T10:00:00Z"),
    ]);
    expect(batches).toHaveLength(1);
    expect(batches[0].batchName).toBeNull();
    expect(batches[0].items).toHaveLength(3);
    expect(batches[0].issuedAt).toBe("2026-12-01T10:05:00Z");
  });

  it("merges rows with the same batchName even across long gaps or different dates", () => {
    const batches = groupIssueBatches([
      row("a", "2026-12-02T14:00:00Z", "2026-12-08", "Kunjungan SMKN 1 Malang"),
      row("b", "2026-12-02T11:00:00Z", "2026-12-02", "PKL Gelombang 2"),
      row("a", "2026-12-01T08:00:00Z", "2026-12-08", "  kunjungan smkn 1 malang "),
    ]);
    expect(batches).toHaveLength(2);
    expect(batches[0].batchName).toBe("Kunjungan SMKN 1 Malang");
    expect(batches[0].items).toHaveLength(2);
    expect(batches[1].batchName).toBe("PKL Gelombang 2");
    expect(batches[1].items).toHaveLength(1);
  });

  it("splits unnamed runs on another template, another issue date or a long pause", () => {
    const batches = groupIssueBatches([
      row("a", "2026-12-01T12:00:00Z"),
      row("b", "2026-12-01T11:59:00Z"),
      row("b", "2026-12-01T11:58:00Z", "2026-11-30"),
      row("b", "2026-12-01T09:00:00Z", "2026-11-30"),
    ]);
    expect(batches.map((batch) => batch.items.length)).toEqual([1, 1, 1, 1]);
  });

  it("returns nothing for no rows", () => {
    expect(groupIssueBatches([])).toEqual([]);
  });
});

describe("groupCertificatesByBatch", () => {
  it("groups named certificates case-insensitively and collects unnamed rows at the end", () => {
    const groups = groupCertificatesByBatch([
      { id: "1", batchName: null },
      { id: "2", batchName: "Batch A" },
      { id: "3", batchName: "batch a" },
      { id: "4", batchName: "Batch B" },
      { id: "5", batchName: "" },
    ]);
    expect(groups).toEqual([
      {
        batchName: "Batch A",
        items: [
          { id: "2", batchName: "Batch A" },
          { id: "3", batchName: "batch a" },
        ],
      },
      { batchName: "Batch B", items: [{ id: "4", batchName: "Batch B" }] },
      {
        batchName: null,
        items: [
          { id: "1", batchName: null },
          { id: "5", batchName: "" },
        ],
      },
    ]);
  });
});
