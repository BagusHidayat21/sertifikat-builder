import { describe, expect, it } from "vitest";
import { isShown, mapLineLayers, resolveTextLayers } from "./build-render-params";
import type { LineLayerConfig } from "@/types/template-layout";

describe("isShown", () => {
  const data = { materi_1: "Company Profile", materi_2: "Demo", materi_3: "  " };

  it("shows a layer without a condition", () => {
    expect(isShown(undefined, data)).toBe(true);
  });

  it("needs every filled value to have text (spaces do not count)", () => {
    expect(isShown({ filled: ["materi_1", "materi_2"] }, data)).toBe(true);
    expect(isShown({ filled: ["materi_3"] }, data)).toBe(false);
    expect(isShown({ filled: ["unknown"] }, data)).toBe(false);
  });

  it("needs every empty value to have none: the row after the last one filled", () => {
    expect(isShown({ filled: ["materi_2"], empty: ["materi_3"] }, data)).toBe(true);
    expect(isShown({ filled: ["materi_1"], empty: ["materi_2"] }, data)).toBe(false);
  });
});

describe("mapLineLayers", () => {
  const line = (id: string, extra: Partial<LineLayerConfig> = {}): LineLayerConfig => ({
    id,
    xPercent: 0.1,
    yPercent: 0.5,
    widthPercent: 0.8,
    thickness: 2,
    color: "#000000",
    ...extra,
  });

  it("keeps only the lines whose condition matches the values", () => {
    const layers = [
      line("row_1", { showWhen: { filled: ["materi_1"] } }),
      line("row_2", { showWhen: { filled: ["materi_2"] } }),
      line("always"),
      line("hidden", { visible: false }),
    ];
    const ids = mapLineLayers(layers, { materi_1: "Company Profile" }).map((l) => l.id);
    expect(ids).toEqual(["row_1", "always"]);
  });

  it("passes a vertical length on and leaves it out for horizontal rules", () => {
    const [vertical, horizontal] = mapLineLayers([
      line("column", { heightPercent: 0.25 }),
      line("rule"),
    ]);
    expect(vertical.heightPercent).toBe(0.25);
    expect("heightPercent" in horizontal).toBe(false);
  });
});

describe("resolveTextLayers textTransform", () => {
  const values = {
    memberName: "budi santoso",
    certData: {},
    final: {
      certificate_no: "cert-001",
      description: "ATAS PARTISIPASINYA. TERIMA KASIH!",
      issue_date: "2026-12-14",
      expired_date: "",
    },
    dateFormat: "DD MMMM YYYY",
    numberingVars: {},
  };

  it("applies layer-level uppercase and sentence transforms after variable resolution", () => {
    const resolved = resolveTextLayers(
      [
        { id: "name", fontSize: 32, color: "#000", textTransform: "uppercase" },
        { id: "description", fontSize: 16, color: "#000", textTransform: "sentence" },
      ],
      "certificate",
      values,
    );

    expect(resolved[0].text).toBe("BUDI SANTOSO");
    expect(resolved[1].text).toBe("Atas partisipasinya. Terima kasih!");
  });

  it("applies per-span textTransform on inline-formatted richText after substitution", () => {
    const resolved = resolveTextLayers(
      [
        {
          id: "custom_line",
          fontSize: 18,
          color: "#000",
          hasInlineFormatting: true,
          defaultText: "diberikan kepada {name}",
          richText: [
            { text: "diberikan kepada ", textTransform: "sentence" },
            { text: "{name}", fontWeight: "bold", textTransform: "uppercase" },
          ],
        },
      ],
      "certificate",
      values,
    );

    expect(resolved[0].text).toBe("Diberikan kepada BUDI SANTOSO");
    expect(resolved[0].richText?.map((s) => s.text)).toEqual(["Diberikan kepada ", "BUDI SANTOSO"]);
  });

  it("forces dynamic {variable} text layers to overlay even if saved as preprinted", () => {
    const resolved = resolveTextLayers(
      [
        {
          id: "keterangan",
          fontSize: 26,
          color: "#000000",
          layer: "preprinted",
          hasInlineFormatting: true,
          useDefaultText: true,
          defaultText:
            "Telah mengikuti {acara} dan Kunjungan Industri di PT Universal Big Data (UBIG)",
          richText: [
            { text: "Telah mengikuti ", fontWeight: "normal", fontFamily: "Poppins" },
            { text: "{acara}", fontWeight: "bold", fontFamily: "Poppins" },
            {
              text: " dan Kunjungan Industri di PT Universal Big Data (UBIG)",
              fontWeight: "normal",
              fontFamily: "Poppins",
            },
          ],
        },
        {
          id: "static_motto",
          fontSize: 16,
          color: "#000000",
          layer: "preprinted",
          useDefaultText: true,
          defaultText: "Sudah tercetak permanen di kertas",
        },
      ],
      "certificate",
      {
        ...values,
        excelRowData: { acara: "Workshop Cyber Security" },
      },
    );

    expect(resolved[0].layer).toBe("overlay");
    expect(resolved[0].text).toBe(
      "Telah mengikuti Workshop Cyber Security dan Kunjungan Industri di PT Universal Big Data (UBIG)",
    );
    // Static preprinted layers with no dynamic variables remain preprinted.
    expect(resolved[1].layer).toBe("preprinted");
  });
});
