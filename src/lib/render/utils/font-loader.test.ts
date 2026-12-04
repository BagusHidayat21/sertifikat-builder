import { afterEach, describe, expect, it, vi } from "vitest";
import { loadFontsForTextLayers } from "./font-loader";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("loadFontsForTextLayers", () => {
  it("waits for the face even when document.fonts.check() already reports it ready", async () => {
    let loaded = false;
    const load = vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      loaded = true;
      return [];
    });
    vi.stubGlobal("FontFace", class {});
    vi.stubGlobal("document", {
      // Chromium answers true for a face that is still loading.
      fonts: { add: vi.fn(), check: () => true, load, ready: Promise.resolve() },
      createElement: () => ({
        getContext: () => ({
          font: "",
          measureText: () => ({ actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }),
        }),
      }),
    });

    await loadFontsForTextLayers([{ fontFamily: "Poppins", fontWeight: "normal", fontSize: 36 }]);

    expect(load).toHaveBeenCalledWith("normal normal 36px Poppins");
    expect(loaded).toBe(true);
  });
});
