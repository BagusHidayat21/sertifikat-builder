import { describe, expect, it } from "vitest";
import {
  barHeight,
  bucketCreatedAtByMonth,
  checklistFrom,
  dayPartInJakarta,
  monthRanges,
  startOfMonth,
  templateImageSrc,
  type OverviewCounts,
} from "./service";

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

describe("monthRanges", () => {
  it("ends with the current month and crosses the year boundary", () => {
    const ranges = monthRanges(new Date(2026, 1, 14), 3);
    expect(ranges.map(({ start }) => [start.getFullYear(), start.getMonth()])).toEqual([
      [2025, 11],
      [2026, 0],
      [2026, 1],
    ]);
    expect(ranges[2].end).toEqual(new Date(2026, 2, 1));
  });
});

describe("bucketCreatedAtByMonth", () => {
  it("counts timestamps using half-open [start, end) month bounds", () => {
    const ranges = monthRanges(new Date(2026, 1, 14), 3);
    const timestamps = [
      new Date(2025, 10, 30, 23, 59, 59).toISOString(), // before range
      ranges[0].start.toISOString(), // exact start of month 0
      new Date(2025, 11, 15, 12, 0, 0).toISOString(), // month 0
      ranges[1].start.toISOString(), // exact boundary -> month 1, not month 0
      new Date(2026, 1, 20, 8, 30, 0).toISOString(), // month 2
      ranges[2].end.toISOString(), // exact end -> excluded
      "not-a-date",
    ];
    expect(bucketCreatedAtByMonth(timestamps, ranges)).toEqual([2, 1, 1]);
  });

  it("returns zeros for empty timestamps", () => {
    const ranges = monthRanges(new Date(2026, 1, 14), 3);
    expect(bucketCreatedAtByMonth([], ranges)).toEqual([0, 0, 0]);
  });
});

describe("dayPartInJakarta", () => {
  it("follows the clock in WIB (UTC+7)", () => {
    expect(dayPartInJakarta(new Date("2026-12-03T01:00:00Z"))).toBe("morning");
    expect(dayPartInJakarta(new Date("2026-12-03T05:30:00Z"))).toBe("midday");
    expect(dayPartInJakarta(new Date("2026-12-03T09:00:00Z"))).toBe("afternoon");
    expect(dayPartInJakarta(new Date("2026-12-03T14:00:00Z"))).toBe("evening");
  });
});

describe("templateImageSrc", () => {
  it("serves stored files through the same-origin proxy", () => {
    expect(templateImageSrc({ image_path: "a b.png", certificate_image_url: null })).toBe(
      "/api/template-image?path=a%20b.png&bucket=templates",
    );
  });

  it("keeps full URLs and roots relative ones", () => {
    expect(templateImageSrc({ image_path: null, certificate_image_url: "https://x/y.png" })).toBe(
      "https://x/y.png",
    );
    expect(templateImageSrc({ image_path: null, certificate_image_url: "template/y.png" })).toBe(
      "/template/y.png",
    );
    expect(templateImageSrc({ image_path: null, certificate_image_url: null })).toBeNull();
  });
});

describe("barHeight", () => {
  it("scales to the tallest bar and keeps small values visible", () => {
    expect(barHeight(50, 100)).toBe(50);
    expect(barHeight(1, 1000)).toBe(4);
    expect(barHeight(0, 10)).toBe(0);
    expect(barHeight(3, 0)).toBe(0);
  });
});
