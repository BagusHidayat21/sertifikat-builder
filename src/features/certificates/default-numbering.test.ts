import { describe, expect, it, vi } from "vitest";
import {
  allocateAtomicNumber,
  defaultCertificateScope,
  defaultCheckScope,
  deriveTenantCodeFromName,
  formatDatePrefix,
  formatDefaultCertificateNo,
  normalizeTenantCode,
  parseLegacySequence,
} from "./default-numbering";

describe("default-numbering helpers", () => {
  it("normalizes and derives tenant codes consistently with SQL helper", () => {
    expect(normalizeTenantCode(" ubig-01! ")).toBe("UBIG01");
    expect(normalizeTenantCode("ABCDEFGHIJKLM")).toBe("ABCDEFGHIJ");
    expect(deriveTenantCodeFromName("PT Universal Big Data")).toBe("UBD");
    expect(deriveTenantCodeFromName("SMK Negeri 1 Malang")).toBe("SN1M");
    expect(deriveTenantCodeFromName("Akademi Digital")).toBe("AKDI");
    expect(deriveTenantCodeFromName("Dicoding")).toBe("DICO");
    expect(deriveTenantCodeFromName("***")).toBe("ORG");
  });

  it("formats YYMMDD date prefixes and scopes cleanly", () => {
    const prefix = formatDatePrefix(new Date(2026, 11, 4)); // Dec 4, 2026
    expect(prefix).toBe("261204");
    expect(defaultCertificateScope(prefix)).toBe("default:261204");
    expect(defaultCertificateScope(prefix, "tenant-1")).toBe("default:tenant-1:261204");
    expect(defaultCheckScope()).toBe("check:global");
    expect(defaultCheckScope("tpl-1")).toBe("check:tpl-1");
  });

  it("formats per-tenant daily numbers and keeps legacy fallback without code", () => {
    expect(formatDefaultCertificateNo("261223", 1, "UBIG")).toBe("UBIG-261223-001");
    expect(formatDefaultCertificateNo("261223", 42, "ubig")).toBe("UBIG-261223-042");
    expect(formatDefaultCertificateNo("261223", 1000, "UBIG")).toBe("UBIG-261223-1000");
    expect(formatDefaultCertificateNo("261204", 1)).toBe("261204001");
    expect(formatDefaultCertificateNo("261204", 42)).toBe("261204042");
    expect(formatDefaultCertificateNo("261204", 1000)).toBe("2612041000");
  });

  it("parses legacy and per-tenant numeric suffixes safely without returning NaN", () => {
    expect(parseLegacySequence("UBIG-261223-015", "261223", "UBIG")).toBe(15);
    expect(parseLegacySequence("UBIG-261223-ABC", "261223", "UBIG")).toBe(0);
    expect(parseLegacySequence("OTHER-261223-001", "261223", "UBIG")).toBe(0);
    expect(parseLegacySequence("261204015", "261204")).toBe(15);
    expect(parseLegacySequence("261204ABC", "261204")).toBe(0);
    expect(parseLegacySequence("OTHER-001", "261204")).toBe(0);
  });
});

describe("allocateAtomicNumber", () => {
  it("gives distinct sequential numbers to concurrent callers", async () => {
    let counter = 0;
    const nextSeq = vi.fn(async () => ++counter);
    const exists = vi.fn(async () => false);
    const legacyMaxSeq = vi.fn(async () => 0);

    const results = await Promise.all([
      allocateAtomicNumber("default:261204", {
        nextSeq,
        exists,
        legacyMaxSeq,
        format: (seq) => formatDefaultCertificateNo("261204", seq),
      }),
      allocateAtomicNumber("default:261204", {
        nextSeq,
        exists,
        legacyMaxSeq,
        format: (seq) => formatDefaultCertificateNo("261204", seq),
      }),
      allocateAtomicNumber("default:261204", {
        nextSeq,
        exists,
        legacyMaxSeq,
        format: (seq) => formatDefaultCertificateNo("261204", seq),
      }),
    ]);

    expect(results).toEqual(["261204001", "261204002", "261204003"]);
    expect(legacyMaxSeq).not.toHaveBeenCalled();
  });

  it("catches up past pre-existing legacy rows when a scope counter starts at 1", async () => {
    let counter = 0;
    const existing = new Set(["261204001", "261204002"]);
    const num = await allocateAtomicNumber("default:261204", {
      nextSeq: async () => ++counter,
      exists: async (candidate) => existing.has(candidate),
      legacyMaxSeq: async () => 0,
      format: (seq) => formatDefaultCertificateNo("261204", seq),
    });

    expect(num).toBe("261204003");
    expect(counter).toBe(3);
  });

  it("falls back to legacy max scan only when the atomic RPC is unavailable", async () => {
    const num = await allocateAtomicNumber("default:261204", {
      nextSeq: async () => null,
      exists: async () => false,
      legacyMaxSeq: async () => 7,
      format: (seq) => formatDefaultCertificateNo("261204", seq),
    });

    expect(num).toBe("261204008");
  });
});
