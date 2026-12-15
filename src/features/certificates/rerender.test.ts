import { describe, expect, it, vi } from "vitest";
import type { Template } from "@/features/templates";
import type { TemplateLayoutConfig } from "@/types/template-layout";
import type { CertificateRenderData } from "./types";

vi.mock("@/lib/supabase/client", () => ({ supabaseClient: {} }));
vi.mock("@/features/templates", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/templates")>();
  return {
    ...actual,
    getTemplateImageUrl: vi.fn(async () => "https://example.test/front.png"),
    getTemplateScoreImageUrl: vi.fn(() => "https://example.test/back.png"),
  };
});

const { buildRerenderPlan } = await import("./rerender");

describe("buildRerenderPlan customValues", () => {
  it("applies customValues overrides across excelRowData, scoreData, numberingVars, and auto-populates prestasi", async () => {
    const layout = {
      version: "1.1",
      lastSavedAt: "2026-12-15T00:00:00.000Z",
      canvas: { width: 1500, height: 2121 },
      certificate: {
        textLayers: [
          {
            id: "jabatan",
            x: 0,
            y: 0,
            xPercent: 0.5,
            yPercent: 0.5,
            fontSize: 20,
            color: "#000000",
            fontWeight: "bold",
            fontFamily: "Open Sans",
          },
        ],
      },
      score: {
        textLayers: [
          {
            id: "nilai",
            x: 0,
            y: 0,
            xPercent: 0.5,
            yPercent: 0.5,
            fontSize: 20,
            color: "#000000",
            fontWeight: "bold",
            fontFamily: "Open Sans",
          },
        ],
      },
    } as unknown as TemplateLayoutConfig;

    const template = {
      id: "tpl-1",
      name: "Serkom",
      layout_config: layout,
      certificate_image_url: "https://example.test/front.png",
      score_image_url: "https://example.test/back.png",
    } as unknown as Template;

    const renderData: CertificateRenderData = {
      version: 1,
      layoutSavedAt: "2026-12-15T00:00:00.000Z",
      memberName: "Aretha Damayanthi",
      certData: {},
      dateFormat: "dd-mm-yyyy",
      excelRowData: { jabatan: "Web Developer", penguji_asesor: "Atmaja" },
      scoreData: { nilai: "80", prestasi: "" },
      numberingVars: {
        registration_no: "REG-UBIG/VGD/2026/041",
        check_number: "ABC",
        verify_url: "https://example.test/cek/ABC",
        nama_kapital: "ARETHA DAMAYANTHI",
      },
    };

    const plan = await buildRerenderPlan({
      certificate: {
        id: "cert-1",
        xid: "xid1",
        public_id: "pub1",
        check_number: "ABC",
        certificate_image_url: null,
        certificate_thumbnail_url: null,
        score_image_url: null,
        score_thumbnail_url: null,
        pdf_url: null,
      },
      template,
      layout,
      renderData,
      edits: {
        certificate_no: "SERKOM/UBIG/VGD/041/2026",
        name: "Aretha Damayanthi",
        description: "Merancang game",
        issue_date: "2026-04-15",
        expired_date: "2029-04-15",
        customValues: {
          jabatan: "Pengembang Video Game",
          penguji_asesor: "Atmaja Tri Risma Wijaya, S.E.",
          nilai: "95",
        },
      },
    });

    expect(plan.renderData.excelRowData?.jabatan).toBe("Pengembang Video Game");
    expect(plan.renderData.excelRowData?.penguji_asesor).toBe("Atmaja Tri Risma Wijaya, S.E.");
    expect(plan.renderData.scoreData).toEqual({ nilai: "95", prestasi: "SANGAT BAIK" });
    expect(plan.front.textLayers.find((l) => l.id === "jabatan")?.text).toBe(
      "Pengembang Video Game",
    );
  });
});
