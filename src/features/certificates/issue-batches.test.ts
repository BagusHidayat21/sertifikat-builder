import { describe, expect, it } from "vitest";
import { groupIssueBatches } from "./issue-batches";

const row = (templateId: string | null, createdAt: string, issueDate = "2026-12-01") => ({
  templateId,
  issueDate,
  createdAt,
});

describe("groupIssueBatches", () => {
  it("keeps certificates of one run together", () => {
    const batches = groupIssueBatches([
      row("a", "2026-12-01T10:05:00Z"),
      row("a", "2026-12-01T10:04:00Z"),
      row("a", "2026-12-01T10:00:00Z"),
    ]);
    expect(batches).toHaveLength(1);
    expect(batches[0].items).toHaveLength(3);
    expect(batches[0].issuedAt).toBe("2026-12-01T10:05:00Z");
  });

  it("splits on another template, another issue date or a long pause", () => {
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
