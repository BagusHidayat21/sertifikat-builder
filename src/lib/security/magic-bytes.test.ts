import { describe, expect, it } from "vitest";
import { hasValidMagicBytes } from "./magic-bytes";

describe("hasValidMagicBytes", () => {
  it("accepts valid signatures for pdf, png, jpg/jpeg, and webp", () => {
    expect(hasValidMagicBytes(Buffer.from("%PDF-1.7\n"), "pdf")).toBe(true);
    expect(
      hasValidMagicBytes(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]), "png"),
    ).toBe(true);
    expect(hasValidMagicBytes(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), "jpg")).toBe(true);
    expect(hasValidMagicBytes(Buffer.from([0xff, 0xd8, 0xff, 0xe1]), "jpeg")).toBe(true);
    expect(hasValidMagicBytes(Buffer.from("RIFF\x00\x00\x00\x00WEBPVP8 "), "webp")).toBe(true);
  });

  it("rejects spoofed HTML/scripts and unknown extensions", () => {
    const html = Buffer.from("<html><script>alert(1)</script></html>");
    expect(hasValidMagicBytes(html, "pdf")).toBe(false);
    expect(hasValidMagicBytes(html, "png")).toBe(false);
    expect(hasValidMagicBytes(html, "jpg")).toBe(false);
    expect(hasValidMagicBytes(html, "webp")).toBe(false);
    expect(hasValidMagicBytes(Buffer.from("RIFF\x00\x00\x00\x00AVI "), "webp")).toBe(false);
    expect(hasValidMagicBytes(Buffer.from("%PDF-1.4"), "svg")).toBe(false);
    expect(hasValidMagicBytes(Buffer.from([0x89, 0x50]), "png")).toBe(false);
  });
});
