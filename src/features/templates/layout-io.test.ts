import { describe, expect, it } from "vitest";
import { layoutJsonFileName, parseLayoutJson } from "./layout-io";

describe("layoutJsonFileName", () => {
  it("builds a clean lowercase filename", () => {
    expect(layoutJsonFileName("Sertifikat Kompetensi (Serkom) - SMKN 4 Malang")).toBe(
      "sertifikat-kompetensi-serkom-smkn-4-malang-layout.json",
    );
  });
});

describe("parseLayoutJson", () => {
  it("parses valid single and dual template layouts", () => {
    const raw = JSON.stringify({
      version: "1.1",
      certificate: {
        textLayers: [{ id: "name", fontSize: 32, x: 100, y: 200 }],
        photoLayers: [],
        qrLayers: [],
      },
      score: {
        textLayers: [{ id: "nilai", fontSize: 18, x: 50, y: 100 }],
      },
    });
    const res = parseLayoutJson(raw);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.layout.certificate?.textLayers).toHaveLength(1);
      expect(res.layout.score?.textLayers).toHaveLength(1);
    }
  });

  it("rejects malformed JSON and empty/missing certificate layers", () => {
    expect(parseLayoutJson("{bad")).toEqual({ ok: false, error: "invalidJson" });
    expect(parseLayoutJson(JSON.stringify({ certificate: { textLayers: [] } }))).toEqual({
      ok: false,
      error: "invalidLayout",
    });
    expect(parseLayoutJson(JSON.stringify({ foo: "bar" }))).toEqual({
      ok: false,
      error: "invalidLayout",
    });
  });
});
