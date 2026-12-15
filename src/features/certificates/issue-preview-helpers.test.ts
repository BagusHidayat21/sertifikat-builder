import { describe, expect, it } from "vitest";
import { findLongestPreviewTargets, summarizeColumnDistributions } from "./issue-preview-helpers";
import type { IssueFields } from "./issue-plan";

const fields: IssueFields = {
  custom: [
    { id: "jabatan", label: "Jabatan", side: "certificate" },
    { id: "deskripsi", label: "Deskripsi", side: "certificate" },
    { id: "skema", label: "Skema", side: "certificate" },
    { id: "penguji_asesor", label: "Penguji Asesor", side: "score" },
    { id: "nisn", label: "NISN", side: "certificate" },
  ],
  scores: [],
};

const mapping = {
  name: "Nama",
  jabatan: "Jabatan",
  deskripsi: "Deskripsi",
  skema: "Skema",
  penguji_asesor: "Penguji Asesor",
  nisn: "NISN",
};

describe("findLongestPreviewTargets", () => {
  it("finds unique row indices for longest description, jabatan, and name", () => {
    const rows = [
      {
        Nama: "Ayu",
        Jabatan: "Web",
        Deskripsi: "Mengembangkan dan menguji aplikasi web sesuai standar industri.",
      },
      {
        Nama: "Budi Santoso",
        Jabatan: "Pengembang Video Game (Video Game Developer)",
        Deskripsi: "Merancang, mengembangkan, dan menguji video game sesuai standar industri.",
      },
      {
        Nama: "Muhammad Fariz Alfarizqy Putra Ramadhan",
        Jabatan: "Web",
        Deskripsi: "Web",
      },
    ];
    const targets = findLongestPreviewTargets(rows, mapping, fields, [2, 6, 15]);
    expect(
      targets.map((t) => ({ fieldId: t.fieldId, index: t.index, recordNumber: t.recordNumber })),
    ).toEqual([
      { fieldId: "deskripsi", index: 1, recordNumber: 6 },
      { fieldId: "name", index: 2, recordNumber: 15 },
    ]);
  });

  it("returns empty when all values have the same length or only 1 row", () => {
    expect(findLongestPreviewTargets([{ Nama: "A" }], mapping, fields)).toEqual([]);
    expect(
      findLongestPreviewTargets(
        [
          { Nama: "Ana", Deskripsi: "Same" },
          { Nama: "Budi", Deskripsi: "Same" },
        ],
        mapping,
        fields,
      ),
    ).toEqual([{ index: 1, recordNumber: null, fieldId: "name", label: "Nama", length: 4 }]);
  });
});

describe("summarizeColumnDistributions", () => {
  it("summarizes categorical columns (2..8 distinct values) and skips identifier columns", () => {
    const rows = [
      ...Array.from({ length: 64 }, (_, i) => ({
        Nama: `Siswa Web ${i}`,
        NISN: `001${i}`,
        Jabatan: "Pemrogram Web Junior (Junior Web Programmer)",
        Skema: "UBIG-SKEMA/JWP/001/2026",
        "Penguji Asesor": i % 2 === 0 ? "Bagus Hidayat, S.Pd." : "Ahmad Fauzan Arif, S.Kom.",
      })),
      ...Array.from({ length: 16 }, (_, i) => ({
        Nama: `Siswa Game ${i}`,
        NISN: `002${i}`,
        Jabatan: "Pengembang Video Game (Video Game Developer)",
        Skema: "UBIG-SKEMA/VGD/001/2026",
        "Penguji Asesor":
          i % 2 === 0 ? "Achmad Adi Prasetiyo, S.E." : "Atmaja Tri Risma Wijaya, S.E.",
      })),
    ];

    const summary = summarizeColumnDistributions(rows, mapping, fields);
    expect(summary.map((s) => s.fieldId)).toEqual(["jabatan", "skema", "penguji_asesor"]);
    expect(summary[0].items).toEqual([
      { value: "Pemrogram Web Junior (Junior Web Programmer)", count: 64 },
      { value: "Pengembang Video Game (Video Game Developer)", count: 16 },
    ]);
    expect(summary[2].items).toHaveLength(4);
  });
});
