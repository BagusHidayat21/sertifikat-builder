import { describe, expect, it, vi } from "vitest";
import type { Template } from "@/features/templates";
import type { TemplateLayoutConfig } from "@/types/template-layout";
import type { IssueAnswers } from "./issue-params";

vi.mock("@/lib/supabase/client", () => ({ supabaseClient: {} }));
const { recipientValues } = await import("./issue-params");

function baseAnswers(overrides: Partial<IssueAnswers> = {}): IssueAnswers {
  const layout = {
    version: "1.1",
    lastSavedAt: "2026-12-15T00:00:00.000Z",
    canvas: { width: 1500, height: 2121 },
    certificate: { textLayers: [] },
    score: { textLayers: [] },
    numbering: {
      sequenceKey: "ubig-serkom-jwp",
      certificateNo: "SERKOM/UBIG/RPL/{SEQ:3}/{YYYY}",
      checkNumber: "{RAND:10}",
      variables: {
        registration_no: "REG-UBIG/{YYYY}/{SEQ:3}",
      },
    },
  } as unknown as TemplateLayoutConfig;

  const template = {
    id: "tpl-1",
    tenant_id: "tenant-1",
    name: "Serkom SMKN 4",
    layout_config: layout,
    is_dual_template: true,
  } as unknown as Template;

  return {
    template,
    source: "excel",
    fields: {
      custom: [
        { id: "jabatan", label: "Jabatan", side: "certificate" },
        { id: "deskripsi", label: "Deskripsi", side: "certificate" },
      ],
      scores: [
        { id: "nilai", label: "Nilai", side: "score" },
        { id: "prestasi", label: "Prestasi", side: "score", optional: true },
      ],
    },
    recipients: [],
    members: [],
    sheetRows: [
      {
        Nama: "Aretha Damayanthi",
        "Nomor Sertifikat": "SERKOM/UBIG/VGD/041/2026",
        "Nomor Registrasi": "REG-UBIG/VGD/2026/041",
        Jabatan: "Pengembang Video Game (Video Game Developer)",
        Deskripsi: "Merancang, mengembangkan, dan menguji video game sesuai standar industri.",
        Nilai: "92",
        "Kode 1": "J.62GIM00.002.2",
      },
    ],
    mapping: {
      name: "Nama",
      certificate_no: "Nomor Sertifikat",
      registration_no: "Nomor Registrasi",
      jabatan: "Jabatan",
      deskripsi: "Deskripsi",
      nilai: "Nilai",
    },
    issueDate: "2026-04-15",
    expiredDate: "2029-04-15",
    dateFormat: "dd-mm-yyyy",
    description: "",
    custom: {},
    scores: {},
    ...overrides,
  };
}

const sampleArg = {
  certificateNo: "SERKOM/UBIG/RPL/001/2026",
  checkNumber: "ABC1234567",
  verifyUrl: "https://example.test/cek/contoh",
  variables: {
    registration_no: "REG-UBIG/2026/001",
  },
};

describe("recipientValues", () => {
  it("uses real certificate_no, registration_no, and extra columns from the sheet row (zero dummy override)", () => {
    const values = recipientValues(baseAnswers(), sampleArg, 0);
    expect(values).not.toBeNull();
    expect(values?.memberName).toBe("Aretha Damayanthi");
    expect(values?.final.certificate_no).toBe("SERKOM/UBIG/VGD/041/2026");
    expect(values?.numberingVars.registration_no).toBe("REG-UBIG/VGD/2026/041");
    expect(values?.numberingVars.verify_url).toMatch(/\/verify\/ABC1234567$/);
    expect(values?.excelRowData?.["Kode 1"]).toBe("J.62GIM00.002.2");
    expect(values?.scoreData).toEqual({ nilai: "92", prestasi: "SANGAT BAIK" });
  });

  it("falls back to sample numbers and derives verify_url from sample certificateNo when sheet leaves them empty", () => {
    const values = recipientValues(
      baseAnswers({
        sheetRows: [{ Nama: "Farel Rasyah", Jabatan: "Web Developer", Deskripsi: "Web" }],
        mapping: { name: "Nama", jabatan: "Jabatan", deskripsi: "Deskripsi" },
      }),
      {
        certificateNo: "SERKOM/UBIG/RPL/002/2026",
        checkNumber: "",
        verifyUrl: "https://example.test/verify/contoh",
        variables: { registration_no: "REG-UBIG/2026/002" },
      },
      0,
    );
    expect(values?.final.certificate_no).toBe("SERKOM/UBIG/RPL/002/2026");
    expect(values?.numberingVars.registration_no).toBe("REG-UBIG/2026/002");
    expect(values?.numberingVars.verify_url).toMatch(/\/verify\/SERKOM\/UBIG\/RPL\/002\/2026$/);
  });
});
