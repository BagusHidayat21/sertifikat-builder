import { describe, expect, it } from "vitest";
import {
  buildRecipientExportRows,
  findDuplicateRecipients,
  normalizeRecipientName,
  recipientExportFileName,
} from "./recipients-utils";

describe("buildRecipientExportRows", () => {
  it("maps recipient records into localized spreadsheet columns", () => {
    const rows = buildRecipientExportRows(
      [
        {
          id: "m1",
          name: "Ayu Lestari",
          email: "ayu@example.com",
          phone: "08123",
          organization: "PT Maju",
          job: "Designer",
          dateOfBirth: "1998-05-01",
          city: "Bandung",
          address: "Jl. Merdeka 1",
          notes: "VIP",
          certificates: 3,
          createdAt: "2026-04-01T10:20:30.000Z",
        },
        {
          id: "m2",
          name: "Budi",
          email: null,
          phone: null,
          organization: null,
          job: null,
          dateOfBirth: null,
          city: null,
          address: null,
          notes: null,
          certificates: 0,
          createdAt: "2026-04-02T00:00:00.000Z",
        },
      ],
      {
        name: "Nama",
        email: "Email",
        phone: "Telepon",
        organization: "Organisasi",
        job: "Pekerjaan",
        birth: "Tanggal lahir",
        city: "Kota",
        address: "Alamat",
        notes: "Catatan",
        certificates: "Sertifikat",
        added: "Ditambahkan",
      },
    );

    expect(rows).toEqual([
      {
        Nama: "Ayu Lestari",
        Email: "ayu@example.com",
        Telepon: "08123",
        Organisasi: "PT Maju",
        Pekerjaan: "Designer",
        "Tanggal lahir": "1998-05-01",
        Kota: "Bandung",
        Alamat: "Jl. Merdeka 1",
        Catatan: "VIP",
        Sertifikat: 3,
        Ditambahkan: "2026-04-01",
      },
      {
        Nama: "Budi",
        Email: "",
        Telepon: "",
        Organisasi: "",
        Pekerjaan: "",
        "Tanggal lahir": "",
        Kota: "",
        Alamat: "",
        Catatan: "",
        Sertifikat: 0,
        Ditambahkan: "2026-04-02",
      },
    ]);
  });
});

describe("recipientExportFileName", () => {
  it("sanitizes org slug and optional suffix", () => {
    expect(recipientExportFileName("Acme Corp!", "pilihan 12", "2026-04-14")).toBe(
      "penerima-acme-corp-pilihan-12-2026-04-14.xlsx",
    );
  });
});

describe("findDuplicateRecipients", () => {
  const existing = [
    { id: "1", name: "Ayu Lestari", email: "ayu@example.com" },
    { id: "2", name: "Budi Santoso", email: null },
  ];

  it("detects case-insensitive email collisions, within-batch duplicates, and name-only matches", () => {
    const res = findDuplicateRecipients(
      [
        { name: "Ayu L.", email: "AYU@example.com" },
        { name: "  budi   santoso ", email: "" },
        { name: "Citra", email: "citra@example.com" },
        { name: "Citra Copy", email: "CITRA@example.com" },
      ],
      existing,
    );

    expect(res.emailDuplicates).toBe(2);
    expect(res.nameDuplicates).toBe(1);
    expect(res.sampleNames).toEqual(["Ayu L.", "budi   santoso", "Citra Copy"]);
  });

  it("ignores the currently edited recipient when excludeId is provided", () => {
    const res = findDuplicateRecipients([{ name: "Budi Santoso", email: null }], existing, "2");
    expect(res).toEqual({ emailDuplicates: 0, nameDuplicates: 0, sampleNames: [] });
  });

  it("normalizes whitespace and casing in names", () => {
    expect(normalizeRecipientName("  Dr.   Ayu  Lestari ")).toBe("dr. ayu lestari");
  });
});
