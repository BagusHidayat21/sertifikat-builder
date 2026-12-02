import { describe, expect, it } from "vitest";
import { getScorePredicate } from "./score-predicates";

describe("getScorePredicate", () => {
  it.each([
    [100, "SANGAT BAIK"],
    [90, "SANGAT BAIK"],
    [89, "BAIK"],
    [75, "BAIK"],
    [74, "KURANG BAIK"],
    [0, "KURANG BAIK"],
    ["95", "SANGAT BAIK"],
  ])("%j -> %s", (score, expected) => {
    expect(getScorePredicate(score)).toBe(expected);
  });

  it("returns an empty string for empty, text or out-of-range values", () => {
    expect(getScorePredicate("")).toBe("");
    expect(getScorePredicate(null)).toBe("");
    expect(getScorePredicate("Lulus")).toBe("");
    expect(getScorePredicate(101)).toBe("");
  });

  it("uses a custom configuration", () => {
    expect(getScorePredicate(60, [{ minScore: 60, maxScore: 100, predicate: "LULUS" }])).toBe(
      "LULUS",
    );
  });
});
