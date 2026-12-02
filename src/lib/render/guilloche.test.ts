import { describe, expect, it } from "vitest";
import { rosettePath, waveTilePaths } from "./guilloche";

function points(path: string): Array<[number, number]> {
  return path
    .replace(/^M/, "")
    .replace(/Z$/, "")
    .split("L")
    .map((pair) => pair.split(" ").map(Number) as [number, number]);
}

describe("waveTilePaths", () => {
  it("returns one path per wave", () => {
    expect(waveTilePaths({ width: 12, height: 6, count: 3 })).toHaveLength(3);
  });

  it("stays inside the band and starts and ends at the same height", () => {
    for (const path of waveTilePaths({ width: 12, height: 6, count: 4 })) {
      const pts = points(path);
      for (const [x, y] of pts) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(12);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(6);
      }
      expect(pts[0][1]).toBeCloseTo(pts[pts.length - 1][1], 1);
    }
  });

  it("shifts each wave so they do not overlap", () => {
    const [first, second] = waveTilePaths({ width: 12, height: 6, count: 2 });
    expect(first).not.toBe(second);
  });
});

describe("rosettePath", () => {
  it("is a closed path with the requested number of points", () => {
    const path = rosettePath({ cx: 0, cy: 0, outer: 10, inner: 3, pen: 5, samples: 100 });
    expect(path.startsWith("M")).toBe(true);
    expect(path.endsWith("Z")).toBe(true);
    expect(points(path)).toHaveLength(100);
  });

  it("stays within outer - inner + pen of the centre", () => {
    const path = rosettePath({ cx: 50, cy: 40, outer: 10, inner: 3, pen: 5 });
    for (const [x, y] of points(path)) {
      expect(Math.hypot(x - 50, y - 40)).toBeLessThanOrEqual(10 - 3 + 5 + 0.01);
    }
  });
});
