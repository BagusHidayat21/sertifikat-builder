import { describe, expect, it } from "vitest";
import type { ComputedValue } from "@/types/template-layout";
import { computeValues, monthsBetween, parseScore } from "./computed-values";

const rules: Record<string, ComputedValue> = {
  rata_rata: { average: ["a", "b", "c"], decimals: 1 },
  hasil: { predicate: "rata_rata" },
};

describe("parseScore", () => {
  it("reads decimal comma and dot, and rejects text", () => {
    expect(parseScore("82,9")).toBe(82.9);
    expect(parseScore(" 83 ")).toBe(83);
    expect(parseScore("")).toBeNull();
    expect(parseScore("Baik")).toBeNull();
  });
});

describe("computeValues", () => {
  it("averages the filled scores and derives the predicate", () => {
    expect(computeValues(rules, { a: "84", b: "82", c: "" })).toEqual({
      rata_rata: "83",
      hasil: "BAIK",
    });
    expect(computeValues(rules, { a: "90", b: "91", c: "92" }).hasil).toBe("SANGAT BAIK");
    expect(computeValues(rules, { a: "70", b: "72", c: "60" }).hasil).toBe("KURANG BAIK");
  });

  it("uses a decimal comma", () => {
    expect(computeValues(rules, { a: "85", b: "82", c: "83" }).rata_rata).toBe("83,3");
  });

  it("rounds before the predicate so 89,5 is SANGAT BAIK", () => {
    expect(computeValues(rules, { a: "89", b: "90", c: "" }).hasil).toBe("SANGAT BAIK");
  });

  it("keeps values the person gave and skips what cannot be worked out", () => {
    expect(computeValues(rules, { a: "80", rata_rata: "99", hasil: "KHUSUS" })).toEqual({});
    expect(computeValues(rules, {})).toEqual({});
    expect(computeValues(undefined, { a: "1" })).toEqual({});
  });
});

describe("monthsBetween", () => {
  it("counts whole months, both days included", () => {
    expect(monthsBetween("2026-05-01", "2026-10-30")).toBe(6);
    expect(monthsBetween("2025-09-15", "2026-09-14")).toBe(12);
  });

  it("is null for a reversed span and at least 1 for a short one", () => {
    expect(monthsBetween("2026-10-30", "2026-05-01")).toBeNull();
    expect(monthsBetween("2026-05-01", "2026-05-10")).toBe(1);
  });

  it("works out a months rule from a typed date and the issue date", () => {
    const rules: Record<string, ComputedValue> = {
      lama: { months: ["mulai", "issue_date"] },
    };
    expect(computeValues(rules, { mulai: "01-05-2026" }, { issue_date: "2026-10-30" })).toEqual({
      lama: "6",
    });
  });
});

describe("computeValues order", () => {
  it("works out a predicate listed before its average (jsonb reorders keys)", () => {
    const rules: Record<string, ComputedValue> = {
      hasil: { predicate: "rata" },
      rata: { average: ["a", "b"] },
    };
    expect(computeValues(rules, { a: "90", b: "92" })).toEqual({
      rata: "91",
      hasil: "SANGAT BAIK",
    });
  });
});

describe("computeValues sum and upper", () => {
  const computed = {
    total_jam: { sum: ["jam_1", "jam_2", "jam_3", "jam_4"] },
    kegiatan_kapital: { upper: "kegiatan" },
  };

  it("adds the numbers given and skips empty ones, whole when the total is whole", () => {
    const out = computeValues(computed, { jam_1: "1", jam_2: "1,5", jam_3: "0.5", jam_4: "" });
    expect(out.total_jam).toBe("3");
  });

  it("keeps a decimal comma when the total is not whole", () => {
    expect(computeValues(computed, { jam_1: "1", jam_2: "1,5" }).total_jam).toBe("2,5");
  });

  it("gives no total without numbers, and no capitals without text", () => {
    expect(computeValues(computed, { jam_1: "", kegiatan: "  " })).toEqual({});
  });

  it("writes a value in capitals", () => {
    expect(computeValues(computed, { kegiatan: "Workshop Cyber Security" }).kegiatan_kapital).toBe(
      "WORKSHOP CYBER SECURITY",
    );
  });
});
