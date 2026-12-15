import { describe, expect, it } from "vitest";
import { buildZip, crc32, safeZipEntryName } from "./zip";

describe("crc32", () => {
  it("computes the standard IEEE CRC32 value", () => {
    const bytes = new TextEncoder().encode("123456789");
    expect(crc32(bytes)).toBe(0xcbf43926);
  });
});

describe("safeZipEntryName", () => {
  it("sanitizes path separators and reserved characters", () => {
    expect(safeZipEntryName("SERKOM/UBIG/JWP/001 - Aretha: Damayanthi", "pdf")).toBe(
      "SERKOM-UBIG-JWP-001 - Aretha- Damayanthi.pdf",
    );
  });
});

describe("buildZip", () => {
  it("writes valid local header, central directory, EOCD, UTF-8 names, and deduplicates clashes", () => {
    const a = new TextEncoder().encode("hello pdf");
    const b = new TextEncoder().encode("second file — é");
    const archive = buildZip([
      { name: "Sertifikat – Ayu.pdf", data: a },
      { name: "Sertifikat – Ayu.pdf", data: b },
    ]);

    const view = new DataView(archive.buffer);
    // Local file header #1
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    expect(view.getUint16(6, true)).toBe(0x0800);
    expect(view.getUint32(14, true)).toBe(crc32(a));
    expect(view.getUint32(18, true)).toBe(a.length);

    // EOCD at the tail (no comment -> 22 bytes)
    const eocdOffset = archive.length - 22;
    expect(view.getUint32(eocdOffset, true)).toBe(0x06054b50);
    expect(view.getUint16(eocdOffset + 8, true)).toBe(2);
    expect(view.getUint16(eocdOffset + 10, true)).toBe(2);

    const centralOffset = view.getUint32(eocdOffset + 16, true);
    expect(view.getUint32(centralOffset, true)).toBe(0x02014b50);

    // Second entry should be deduplicated with (2)
    const text = new TextDecoder().decode(archive);
    expect(text).toContain("Sertifikat – Ayu.pdf");
    expect(text).toContain("Sertifikat – Ayu (2).pdf");
  });
});
