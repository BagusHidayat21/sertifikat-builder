import { describe, expect, it, vi } from "vitest";
import type { TemplateLayoutConfig, TextLayerConfig } from "@/types/template-layout";

vi.mock("@/lib/supabase/client", () => ({ supabaseClient: {} }));
const { excelTargets, issueFields, isRequired, missingValues } = await import("./issue-plan");

const layer = (id: string, extra: Partial<TextLayerConfig> = {}): TextLayerConfig => ({
  id,
  x: 0,
  y: 0,
  xPercent: 0,
  yPercent: 0,
  fontSize: 12,
  color: "#000000",
  fontWeight: "normal",
  fontFamily: "Poppins",
  ...extra,
});

const layout = {
  version: "1.1",
  lastSavedAt: "",
  certificate: {
    textLayers: [
      layer("kegiatan_text", { defaultText: "Mengikuti {kegiatan}", useDefaultText: true }),
    ],
  },
  score: {
    textLayers: [
      layer("materi_1"),
      layer("materi_2", { optional: true }),
      layer("jam_2", { optional: true }),
      layer("catatan", { defaultText: "–" }),
    ],
  },
} as TemplateLayoutConfig;

describe("optional fields", () => {
  const fields = issueFields(layout, true);

  it("marks values of optional layers as optional, and only those", () => {
    const flags = Object.fromEntries(fields.scores.map((f) => [f.id, isRequired(f)]));
    expect(flags).toEqual({ materi_1: true, materi_2: false, jam_2: false, catatan: false });
    expect(isRequired(fields.custom[0])).toBe(true);
  });

  it("does not ask for optional values or require them as columns", () => {
    expect(missingValues(fields.scores, { materi_1: "Company Profile" })).toEqual([]);
    const labels = {
      name: "Nama",
      email: "Email",
      certificate_no: "Nomor",
      description: "Deskripsi",
      issue_date: "Tanggal",
    };
    const required = excelTargets(fields, labels, layout)
      .filter((t) => t.required)
      .map((t) => t.id);
    expect(required).toEqual(["name", "kegiatan", "materi_1"]);
  });

  it("keeps a value required when another layer prints it without being optional", () => {
    const both = {
      ...layout,
      score: {
        textLayers: [
          layer("a", { defaultText: "{x}", useDefaultText: true, optional: true }),
          layer("b", { defaultText: "{x}", useDefaultText: true }),
        ],
      },
    } as TemplateLayoutConfig;
    expect(issueFields(both, true).scores.map((f) => [f.id, isRequired(f)])).toEqual([["x", true]]);
  });
});
