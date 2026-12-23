import { describe, expect, it } from "vitest";
import {
  certificateCapacity,
  formatSignedMinor,
  ledgerDirection,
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

describe("ledgerDirection", () => {
  it("classifies credits, debits, and zero-charge exempt entries", () => {
    expect(ledgerDirection("welcome_bonus", 20000)).toBe("credit");
    expect(ledgerDirection("issue_debit", -2000)).toBe("debit");
    expect(ledgerDirection("issue_debit", 0)).toBe("zero");
  });
});
