import { describe, expect, it } from "vitest";
import {
  buildCertificateExportRows,
  certificateExportFileName,
  partitionBulkEmailTargets,
  type CertificateExportLabels,
  type ExportableCertificate,
} from "./export-rows";

const LABELS: CertificateExportLabels = {
  certificateNo: "Nomor Sertifikat",
  name: "Nama",
  email: "Email",
  template: "Template",
  batch: "Batch",
  issueDate: "Tanggal Terbit",
  expiredDate: "Berlaku Sampai",
  status: "Status",
  verifyUrl: "Tautan Verifikasi",
  valid: "Sah",
  expired: "Kedaluwarsa",
  noExpiry: "Seumur hidup",
};

const SAMPLE: ExportableCertificate[] = [
  {
    id: "1",
    certificateNo: "SERKOM/001/2026",
    name: "Budi Santoso",
    email: "budi@example.com",
    templateName: "Serkom JWP",
    batchName: "SMKN 4",
    category: "Kompetensi",
    issueDate: "2026-06-01",
    expiredDate: "2029-06-01",
    imageUrl: "https://storage.example/cert1.png",
    scoreImageUrl: null,
    xid: "abc123",
  },
  {
    id: "2",
    certificateNo: "2601010002",
    name: "Ani",
    email: null,
    templateName: "PKL",
    batchName: null,
    category: null,
    issueDate: "2025-01-01",
    expiredDate: "2025-12-31",
    imageUrl: "https://storage.example/cert2.png",
    scoreImageUrl: null,
    xid: null,
  },
];

describe("buildCertificateExportRows", () => {
  it("builds flat rows with valid/expired status and verification URL", () => {
    const rows = buildCertificateExportRows(
      SAMPLE,
      "https://certify.example",
      "2026-12-14",
      LABELS,
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({
      "Nomor Sertifikat": "SERKOM/001/2026",
      Nama: "Budi Santoso",
      Email: "budi@example.com",
      Template: "Serkom JWP",
      Batch: "SMKN 4",
      "Tanggal Terbit": "2026-06-01",
      "Berlaku Sampai": "2029-06-01",
      Status: "Sah",
      "Tautan Verifikasi": "https://certify.example/c/abc123",
    });
    expect(rows[1].Status).toBe("Kedaluwarsa");
    expect(rows[1]["Tautan Verifikasi"]).toBe("https://certify.example/cek/2601010002");
  });
});

describe("certificateExportFileName", () => {
  it("sanitizes labels into safe xlsx filenames", () => {
    expect(certificateExportFileName("Serkom SMKN 4 / 2026")).toBe(
      "rekap-sertifikat-Serkom-SMKN-4-2026.xlsx",
    );
    expect(certificateExportFileName("   ")).toBe("rekap-sertifikat-pilihan.xlsx");
  });
});

describe("partitionBulkEmailTargets", () => {
  it("separates sendable rows from missing email and missing image rows", () => {
    const result = partitionBulkEmailTargets([
      ...SAMPLE,
      { ...SAMPLE[0], id: "3", imageUrl: null },
    ]);
    expect(result.sendable.map((r) => r.id)).toEqual(["1"]);
    expect(result.skippedNoEmail.map((r) => r.id)).toEqual(["2"]);
    expect(result.skippedNoImage.map((r) => r.id)).toEqual(["3"]);
  });
});
