import { describe, expect, it } from "vitest";
import { checklistFrom, startOfMonth, type OverviewCounts } from "./service";

const empty: OverviewCounts = {
  templates: 0,
  readyTemplates: 0,
  certificates: 0,
  certificatesThisMonth: 0,
  recipients: 0,
  team: 1,
};

describe("checklistFrom", () => {
  it("starts with uploading a template", () => {
    const list = checklistFrom(empty);
    expect(list.next).toBe("upload");
    expect(list.steps.every((step) => !step.done)).toBe(true);
  });

  it("moves on as the organization fills up", () => {
    expect(checklistFrom({ ...empty, templates: 2 }).next).toBe("layout");
    expect(checklistFrom({ ...empty, templates: 2, readyTemplates: 1 }).next).toBe("issue");
    expect(
      checklistFrom({ ...empty, templates: 2, readyTemplates: 1, certificates: 40 }).next,
    ).toBe("invite");
  });

  it("is finished once a colleague has joined", () => {
    const list = checklistFrom({
      ...empty,
      templates: 1,
      readyTemplates: 1,
      certificates: 1,
      team: 2,
    });
    expect(list.next).toBeNull();
  });
});

describe("startOfMonth", () => {
  it("returns the first day at midnight", () => {
    const start = startOfMonth(new Date(2026, 11, 3, 15, 30));
    expect([start.getFullYear(), start.getMonth(), start.getDate(), start.getHours()]).toEqual([
      2026, 11, 1, 0,
    ]);
  });
});
