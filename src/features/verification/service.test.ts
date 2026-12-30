import { describe, expect, it } from "vitest";
import {
  certificateValidity,
  certificateVerifyCode,
  checkPath,
  formatCertificateDate,
  formatCheckedAt,
  imageSrc,
  isCertificateExpired,
} from "./service";

describe("isCertificateExpired", () => {
  const today = new Date(2026, 7, 13); // 13 August 2026, local time

  it("is never expired without an expiry date", () => {
    expect(isCertificateExpired(null, today)).toBe(false);
    expect(isCertificateExpired("", today)).toBe(false);
  });

  it("is still valid on its last day", () => {
    expect(isCertificateExpired("2026-08-13", today)).toBe(false);
  });

  it("is expired from the next day", () => {
    expect(isCertificateExpired("2026-08-12", today)).toBe(true);
    expect(isCertificateExpired("2026-08-12T23:59:59Z", today)).toBe(true);
  });

  it("ignores values that are not dates", () => {
    expect(isCertificateExpired("soon", today)).toBe(false);
  });
});

describe("formatCertificateDate", () => {
  it("writes the date out in the page language", () => {
    expect(formatCertificateDate("2026-08-13", "id")).toBe("13 Agustus 2026");
    expect(formatCertificateDate("2026-08-13", "en")).toBe("13 August 2026");
  });

  it("does not shift a calendar date by time zone", () => {
    expect(formatCertificateDate("2026-01-01", "en")).toBe("1 January 2026");
  });

  it("gives null for empty or invalid values", () => {
    expect(formatCertificateDate(null, "id")).toBeNull();
    expect(formatCertificateDate("not a date", "id")).toBeNull();
  });
});

describe("checkPath", () => {
  it("keeps slashes in certificate numbers and encodes the rest", () => {
    expect(checkPath("LPC/K3/2026/0141")).toBe("/verify/LPC/K3/2026/0141");
    expect(checkPath("A B#1")).toBe("/verify/A%20B%231");
  });
});

describe("certificateVerifyCode", () => {
  it("prefers check_number when present and falls back to certificate_no", () => {
    expect(certificateVerifyCode({ check_number: "VSDFFESZV3", certificate_no: "001/2026" })).toBe(
      "VSDFFESZV3",
    );
    expect(certificateVerifyCode({ check_number: "  ", certificate_no: "001/2026" })).toBe(
      "001/2026",
    );
    expect(certificateVerifyCode({ check_number: null, certificate_no: "001/2026" })).toBe(
      "001/2026",
    );
  });
});

describe("imageSrc", () => {
  it("keeps full URLs and site paths, and adds the missing slash to old relative paths", () => {
    expect(imageSrc("https://cdn.example/a.png")).toBe("https://cdn.example/a.png");
    expect(imageSrc("/certificates/a.png")).toBe("/certificates/a.png");
    expect(imageSrc("certificates/a.png")).toBe("/certificates/a.png");
    expect(imageSrc(null)).toBeNull();
  });

  it("appends ?v=<timestamp> when a valid updated_at version is given", () => {
    const iso = "2026-12-14T06:34:42.000Z";
    const ms = new Date(iso).getTime();
    expect(imageSrc("https://cdn.example/a.png", iso)).toBe(`https://cdn.example/a.png?v=${ms}`);
    expect(imageSrc("https://cdn.example/a.png?foo=1", iso)).toBe(
      `https://cdn.example/a.png?foo=1&v=${ms}`,
    );
    expect(imageSrc("certificates/a.png", iso)).toBe(`/certificates/a.png?v=${ms}`);
    expect(imageSrc("https://cdn.example/a.png", "invalid-date")).toBe("https://cdn.example/a.png");
    expect(imageSrc("https://cdn.example/a.png", null)).toBe("https://cdn.example/a.png");
  });
});

describe("certificateValidity", () => {
  const today = new Date(2026, 7, 13);

  it("has no end without an expiry date", () => {
    expect(certificateValidity(null, today)).toEqual({ kind: "permanent" });
    expect(certificateValidity("someday", today)).toEqual({ kind: "permanent" });
  });

  it("is valid through the last day", () => {
    expect(certificateValidity("2026-08-13T00:00:00Z", today)).toEqual({
      kind: "valid",
      until: "2026-08-13",
    });
  });

  it("is expired after the last day", () => {
    expect(certificateValidity("2026-08-12", today)).toEqual({
      kind: "expired",
      since: "2026-08-12",
    });
  });
});

describe("formatCheckedAt", () => {
  it("defaults to UTC and respects an explicit caller timezone", () => {
    const moment = new Date("2026-12-03T07:05:00Z"); // 14:05 in Jakarta
    expect(formatCheckedAt(moment, "en")).toMatch(/3 Dec 2026.*07:05/);
    expect(formatCheckedAt(moment, "id", "Asia/Jakarta")).toMatch(/3 Des 2026.*14[.:]05/);
    expect(formatCheckedAt(moment, "en", "Asia/Jakarta")).toMatch(/3 Dec 2026.*14:05/);
  });
});
