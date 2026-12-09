import { describe, expect, it } from "vitest";
import { findMissingRequiredFields } from "./utils";

describe("findMissingRequiredFields", () => {
  it("accepts legacy layers matched by exact id", () => {
    const missing = findMissingRequiredFields([
      { id: "name" },
      { id: "certificate_no" },
      { id: "issue_date" },
    ]);
    expect(missing).toEqual([]);
  });

  it("accepts v1.1 single-page templates using {variable} placeholders", () => {
    const missing = findMissingRequiredFields([
      { id: "nomor", defaultText: "NOMOR : {certificate_no}" },
      { id: "nama_peserta", defaultText: "{nama_kapital}" },
      { id: "tempat_tanggal", defaultText: "Malang, {issue_date}" },
    ]);
    expect(missing).toEqual([]);
  });

  it("accepts templates using richText variables and custom issueDateFrom", () => {
    const missing = findMissingRequiredFields(
      [
        { id: "nomor", defaultText: "NOMOR : {certificate_no}" },
        { id: "peserta", richText: [{ text: "{nama}", fontWeight: "bold" }] },
        { id: "tanggal", defaultText: "Malang, {selesai_tanggal}" },
      ],
      { issueDateFrom: "selesai_tanggal" },
    );
    expect(missing).toEqual([]);
  });

  it("reports genuinely missing required fields", () => {
    const missing = findMissingRequiredFields([
      { id: "judul", defaultText: "SERTIFIKAT" },
      { id: "nama_peserta", defaultText: "{nama_kapital}" },
    ]);
    expect(missing).toEqual(["certificate_no", "issue_date"]);
  });
});
