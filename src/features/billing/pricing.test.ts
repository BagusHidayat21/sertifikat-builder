import { describe, expect, it } from "vitest";
import {
  certificateCapacity,
  formatCredits,
  formatSignedCredits,
  formatSignedMinor,
  ledgerDirection,
  minorToCredits,
  normalizeCurrency,
} from "./pricing";

describe("normalizeCurrency", () => {
  it("recognises supported ISO codes case-insensitively", () => {
    expect(normalizeCurrency("idr")).toBe("IDR");
    expect(normalizeCurrency(" USD ")).toBe("USD");
    expect(normalizeCurrency("eur")).toBe("EUR");
    expect(normalizeCurrency("sgd")).toBe("SGD");
    expect(normalizeCurrency("gbp")).toBe("GBP");
  });

  it("falls back to USD for unknown or empty values", () => {
    expect(normalizeCurrency("")).toBe("USD");
    expect(normalizeCurrency(null)).toBe("USD");
    expect(normalizeCurrency("JPY")).toBe("USD");
  });
});

describe("certificateCapacity", () => {
  it("computes whole certificates without rounding up", () => {
    expect(certificateCapacity(20000, 2000)).toBe(10);
    expect(certificateCapacity(5999, 2000)).toBe(2);
    expect(certificateCapacity(500, 50)).toBe(10);
    expect(certificateCapacity(49, 50)).toBe(0);
  });

  it("returns 0 safely for zero, negative, or invalid inputs", () => {
    expect(certificateCapacity(0, 2000)).toBe(0);
    expect(certificateCapacity(-500, 2000)).toBe(0);
    expect(certificateCapacity(20000, 0)).toBe(0);
    expect(certificateCapacity(Number.NaN, 2000)).toBe(0);
  });
});

describe("formatSignedMinor", () => {
  it("prefixes positive and negative values cleanly for IDR and USD", () => {
    const plusIdr = formatSignedMinor(20000, "IDR", "id");
    expect(plusIdr.startsWith("+")).toBe(true);
    expect(plusIdr).toContain("20.000");

    const minusUsd = formatSignedMinor(-50, "USD", "en");
    expect(minusUsd.startsWith("-")).toBe(true);
    expect(minusUsd).toContain("0.50");

    const zero = formatSignedMinor(0, "IDR", "id");
    expect(zero.startsWith("+")).toBe(false);
    expect(zero.startsWith("-")).toBe(false);
  });
});

describe("minorToCredits & formatCredits", () => {
  it("converts minor units to credit units (1 kredit = Rp1.000, 1 cert = 2 credits)", () => {
    expect(minorToCredits(20000, "IDR")).toBe(20);
    expect(minorToCredits(2000, "IDR")).toBe(2);
    expect(minorToCredits(500, "USD")).toBe(20);
    expect(minorToCredits(50, "USD")).toBe(2);
    expect(minorToCredits(45, "EUR")).toBe(2);
    expect(minorToCredits(65, "SGD")).toBe(2);
    expect(minorToCredits(40, "GBP")).toBe(2);
    expect(minorToCredits(0, "IDR")).toBe(0);
  });

  it("formats credits with localized unit and signs", () => {
    expect(formatCredits(20000, "IDR", "id")).toBe("20 kredit");
    expect(formatCredits(1000, "IDR", "en")).toBe("1 credit");
    expect(formatCredits(2000, "IDR", "en")).toBe("2 credits");
    expect(formatSignedCredits(20000, "IDR", "id")).toBe("+20 kredit");
    expect(formatSignedCredits(-2000, "IDR", "id")).toBe("-2 kredit");
    expect(formatSignedCredits(0, "IDR", "id")).toBe("0 kredit");
  });
});

describe("ledgerDirection", () => {
  it("classifies credits, debits, and zero-charge exempt entries", () => {
    expect(ledgerDirection("welcome_bonus", 20000)).toBe("credit");
    expect(ledgerDirection("issue_debit", -2000)).toBe("debit");
    expect(ledgerDirection("issue_debit", 0)).toBe("zero");
  });
});
