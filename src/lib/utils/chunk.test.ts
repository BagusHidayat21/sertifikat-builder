import { describe, expect, it } from "vitest";
import { chunkArray, mapInChunks, POSTGREST_IN_CHUNK } from "./chunk";

describe("chunkArray", () => {
  it("splits items into equal-sized chunks with the remainder in the last chunk", () => {
    expect(chunkArray([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it("returns an empty array for empty input", () => {
    expect(chunkArray([], 20)).toEqual([]);
  });

  it("keeps UUID .in() queries safely under proxy URL limits", () => {
    // 36-char UUID + "%2C" (3 chars when encoded) per entry
    expect(POSTGREST_IN_CHUNK * 39).toBeLessThan(1000);
  });

  it("rejects non-positive chunk sizes", () => {
    expect(() => chunkArray([1], 0)).toThrow(RangeError);
    expect(() => chunkArray([1], -5)).toThrow(RangeError);
  });
});

describe("mapInChunks", () => {
  it("preserves chunk order even when later chunks resolve faster", async () => {
    const items = Array.from({ length: 110 }, (_, i) => i + 1);
    const seenSizes: number[] = [];

    const results = await mapInChunks(items, 20, 4, async (chunk, index) => {
      seenSizes.push(chunk.length);
      // Reverse completion timing so later chunks finish first.
      await new Promise((resolve) => setTimeout(resolve, (6 - index) * 2));
      return chunk[0];
    });

    expect(results).toEqual([1, 21, 41, 61, 81, 101]);
    expect(seenSizes.reduce((sum, n) => sum + n, 0)).toBe(110);
    expect(Math.max(...seenSizes)).toBe(20);
  });

  it("never exceeds the requested concurrency", async () => {
    const items = Array.from({ length: 100 }, (_, i) => i);
    let active = 0;
    let peak = 0;

    await mapInChunks(items, 10, 3, async (chunk) => {
      active++;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active--;
      return chunk.length;
    });

    expect(peak).toBeLessThanOrEqual(3);
  });
});
