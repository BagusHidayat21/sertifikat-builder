import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatDateTime,
  formatIsoDateInTimeZone,
  formatMoney,
  formatNumber,
} from "./format";
import { DEFAULT_TIMEZONE, isValidTimeZone, resolveTimeZone } from "./timezone";

describe("timezone helpers", () => {
  it("validates recognized IANA timezones and rejects malformed values", () => {
    expect(isValidTimeZone("UTC")).toBe(true);
    expect(isValidTimeZone("Asia/Jakarta")).toBe(true);
    expect(isValidTimeZone("America/New_York")).toBe(true);
    expect(isValidTimeZone("")).toBe(false);
    expect(isValidTimeZone(null)).toBe(false);
    expect(isValidTimeZone("Mars/Olympus_Mons")).toBe(false);
    expect(isValidTimeZone("x".repeat(65))).toBe(false);
  });

  it("falls back safely on invalid timezones", () => {
    expect(resolveTimeZone("Asia/Tokyo")).toBe("Asia/Tokyo");
    expect(resolveTimeZone("Invalid/Zone")).toBe(DEFAULT_TIMEZONE);
    expect(resolveTimeZone(undefined, "Asia/Jakarta")).toBe("Asia/Jakarta");
  });
});

describe("formatIsoDateInTimeZone", () => {
  it("formats YYYY-MM-DD according to the requested timezone boundary", () => {
    const utcLateEvening = new Date("2026-12-15T20:00:00Z");
    expect(formatIsoDateInTimeZone(utcLateEvening, "UTC")).toBe("2026-12-15");
    expect(formatIsoDateInTimeZone(utcLateEvening, "Asia/Jakarta")).toBe("2026-12-16");
    expect(formatIsoDateInTimeZone(utcLateEvening, "America/Los_Angeles")).toBe("2026-12-15");
  });
});

describe("formatDate & formatDateTime", () => {
  it("formats dates in English and Indonesian with explicit timezones", () => {
    const moment = "2026-12-15T18:30:00Z";
    expect(formatDate(moment, { language: "en", timeZone: "UTC", month: "long" })).toBe(
      "15 December 2026",
    );
    expect(formatDate(moment, { language: "id", timeZone: "Asia/Jakarta", month: "long" })).toBe(
      "16 Desember 2026",
    );
    const dt = formatDateTime(moment, {
      language: "en",
      timeZone: "UTC",
      showTimeZoneName: true,
    });
    expect(dt).toContain("15 Dec 2026");
    expect(dt).toContain("UTC");
  });
});

describe("formatNumber & formatMoney", () => {
  it("formats numbers using locale grouping separators", () => {
    expect(formatNumber(12500, "en")).toBe("12,500");
    expect(formatNumber(12500, "id")).toBe("12.500");
  });

  it("formats minor units cleanly for supported currencies", () => {
    const idrId = formatMoney(2000, "IDR", "id");
    expect(idrId).toContain("2.000");
    expect(idrId).toMatch(/Rp/);

    const usdEn = formatMoney(50, "USD", "en");
    expect(usdEn).toContain("0.50");
    expect(usdEn).toContain("$");

    expect(formatMoney(45, "EUR", "en")).toContain("0.45");
    expect(formatMoney(65, "SGD", "en")).toContain("0.65");
    expect(formatMoney(40, "GBP", "en")).toContain("0.40");
  });
});
