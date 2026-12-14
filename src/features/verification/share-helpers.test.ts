import { describe, expect, it } from "vitest";
import { buildLinkedInAddCertUrl, parseIsoYearMonth, qrDownloadFileName } from "./share-helpers";

describe("parseIsoYearMonth", () => {
  it("extracts year and 1-based month from ISO dates", () => {
    expect(parseIsoYearMonth("2026-08-13")).toEqual({ year: 2026, month: 8 });
    expect(parseIsoYearMonth("2026-12-01T10:00:00Z")).toEqual({ year: 2026, month: 12 });
  });

  it("returns null for empty or invalid strings", () => {
    expect(parseIsoYearMonth(null)).toBeNull();
    expect(parseIsoYearMonth("")).toBeNull();
    expect(parseIsoYearMonth("2026-13-01")).toBeNull();
    expect(parseIsoYearMonth("not-a-date")).toBeNull();
  });
});

describe("buildLinkedInAddCertUrl", () => {
  it("populates all standard LinkedIn certification query parameters", () => {
    const raw = buildLinkedInAddCertUrl({
      name: "Pelatihan Kepemimpinan",
      organizationName: "Yayasan Nusantara",
      issueDate: "2026-03-15",
      expiredDate: "2028-03-15",
      certId: "CERT/2026/001",
      certUrl: "https://certify.example/cek/CERT/2026/001",
    });

    const parsed = new URL(raw);
    expect(parsed.origin + parsed.pathname).toBe("https://www.linkedin.com/profile/add");
    expect(parsed.searchParams.get("startTask")).toBe("CERTIFICATION_NAME");
    expect(parsed.searchParams.get("name")).toBe("Pelatihan Kepemimpinan");
    expect(parsed.searchParams.get("organizationName")).toBe("Yayasan Nusantara");
    expect(parsed.searchParams.get("issueYear")).toBe("2026");
    expect(parsed.searchParams.get("issueMonth")).toBe("3");
    expect(parsed.searchParams.get("expirationYear")).toBe("2028");
    expect(parsed.searchParams.get("expirationMonth")).toBe("3");
    expect(parsed.searchParams.get("certId")).toBe("CERT/2026/001");
    expect(parsed.searchParams.get("certUrl")).toBe("https://certify.example/cek/CERT/2026/001");
  });

  it("omits optional fields when absent", () => {
    const raw = buildLinkedInAddCertUrl({
      name: "Workshop",
      certUrl: "https://certify.example/cek/ABC",
    });
    const parsed = new URL(raw);
    expect(parsed.searchParams.has("organizationName")).toBe(false);
    expect(parsed.searchParams.has("issueYear")).toBe(false);
    expect(parsed.searchParams.has("expirationYear")).toBe(false);
    expect(parsed.searchParams.has("certId")).toBe(false);
  });
});

describe("qrDownloadFileName", () => {
  it("sanitizes slashes and spaces into a safe PNG filename", () => {
    expect(qrDownloadFileName("CERT/2026/001 A")).toBe("qr-CERT-2026-001-A.png");
    expect(qrDownloadFileName("   ")).toBe("qr-sertifikat.png");
  });
});
