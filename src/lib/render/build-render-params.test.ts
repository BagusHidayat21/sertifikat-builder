import { describe, expect, it } from "vitest";
import { isShown, mapLineLayers } from "./build-render-params";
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
