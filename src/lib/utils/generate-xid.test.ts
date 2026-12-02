import { afterEach, describe, expect, it, vi } from "vitest";
import {
  generatePairedXIDFilenames,
  generateXID,
  generateXIDFilename,
  parseXID,
} from "./generate-xid";

afterEach(() => {
  vi.useRealTimers();
});

describe("generateXID", () => {
  it("is URL-safe base36", () => {
    expect(generateXID()).toMatch(/^[0-9a-z]{9,16}$/);
  });

  it("sorts by creation time", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const earlier = generateXID();
    vi.setSystemTime(new Date("2026-06-01T00:00:00Z"));
    const later = generateXID();
    expect(earlier.slice(0, 8) < later.slice(0, 8)).toBe(true);
  });
});

describe("parseXID", () => {
  it("recovers the creation timestamp", () => {
    vi.useFakeTimers();
    const now = new Date("2026-12-02T10:00:00Z");
    vi.setSystemTime(now);
    expect(parseXID(generateXID())).toBe(now.getTime());
  });

  it("returns null for garbage", () => {
    expect(parseXID("!!!!!!!!")).toBeNull();
  });
});

describe("XID filenames", () => {
  it("adds suffix and extension", () => {
    expect(generateXIDFilename("cert")).toMatch(/^[0-9a-z]+_cert\.png$/);
    expect(generateXIDFilename(undefined, "pdf")).toMatch(/^[0-9a-z]+\.pdf$/);
  });

  it("pairs certificate and score files on one XID", () => {
    const { cert, score, xid } = generatePairedXIDFilenames();
    expect(cert).toBe(`${xid}_cert.png`);
    expect(score).toBe(`${xid}_score.png`);
  });
});
