import { describe, expect, it } from "vitest";
import { formatCredits, minorToCredits, normalizeCurrency } from "./credits";

describe("billing credits helpers", () => {
  it("normalizes supported currencies and falls back to USD", () => {
    expect(normalizeCurrency("idr")).toBe("IDR");
    expect(normalizeCurrency("  sgd ")).toBe("SGD");
    expect(normalizeCurrency("JPY")).toBe("USD");
    expect(normalizeCurrency(null)).toBe("USD");
    expect(normalizeCurrency(undefined)).toBe("USD");
  });

  it("converts minor units into credits per currency", () => {
    expect(minorToCredits(20_000, "IDR")).toBe(20);
    expect(minorToCredits(50, "USD")).toBe(2);
    expect(minorToCredits(0, "IDR")).toBe(0);
    expect(minorToCredits(Number.NaN, "IDR")).toBe(0);
  });

  it("formats credits with localized singular/plural units", () => {
    expect(formatCredits(20_000, "IDR", "id")).toBe("20 kredit");
    expect(formatCredits(1_000, "IDR", "en")).toBe("1 credit");
    expect(formatCredits(2_000, "IDR", "en")).toBe("2 credits");
    expect(formatCredits(-2_000, "IDR", "id")).toBe("-2 kredit");
  });
});
