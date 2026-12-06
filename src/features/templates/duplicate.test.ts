import { describe, expect, it } from "vitest";
import type { TemplateLayoutConfig } from "@/types/template-layout";
import {
  assetExtension,
  buildDuplicateName,
  cloneLayoutConfig,
  collectLayoutAssetUrls,
  extractTemplatesBucketPath,
} from "./duplicate";

describe("buildDuplicateName", () => {
  it("appends (Salinan) to the original name", () => {
    expect(buildDuplicateName("Sertifikat Kompetensi JWP")).toBe(
      "Sertifikat Kompetensi JWP (Salinan)",
    );
  });

  it("truncates long names so the total stays within 200 characters", () => {
    const longName = "A".repeat(198);
    const result = buildDuplicateName(longName);
    expect(result.endsWith(" (Salinan)")).toBe(true);
    expect(result.length).toBeLessThanOrEqual(200);
  });

  it("handles blank input gracefully", () => {
    expect(buildDuplicateName("   ")).toBe("Template (Salinan)");
  });
});

describe("extractTemplatesBucketPath", () => {
  it("extracts paths from Supabase public URLs and bare paths", () => {
    expect(
      extractTemplatesBucketPath(
        "https://supabase.example.com/storage/v1/object/public/templates/abc_tpl.png",
      ),
    ).toEqual({ path: "abc_tpl.png", isUrl: true });
    expect(extractTemplatesBucketPath("photo_layers/id-1/sig.png")).toEqual({
      path: "photo_layers/id-1/sig.png",
      isUrl: false,
    });
  });

  it("rejects external URLs, leading slashes, and traversal attempts", () => {
    expect(extractTemplatesBucketPath("https://evil.example.com/image.png")).toBeNull();
    expect(extractTemplatesBucketPath("/template/thumbnails/a.png")).toBeNull();
    expect(extractTemplatesBucketPath("../secret.png")).toBeNull();
    expect(
      extractTemplatesBucketPath(
        "https://supabase.example.com/storage/v1/object/public/templates/..%2Fsecret.png",
      ),
    ).toBeNull();
  });
});

describe("assetExtension", () => {
  it("returns allowed extensions and falls back to png", () => {
    expect(assetExtension("dir/file.PDF")).toBe("pdf");
    expect(assetExtension("dir/file.webp")).toBe("webp");
    expect(assetExtension("dir/file.exe")).toBe("png");
  });
});

describe("cloneLayoutConfig & collectLayoutAssetUrls", () => {
  it("deep-clones layout_config and remaps photo and PDF asset URLs without mutating original", () => {
    const original: TemplateLayoutConfig = {
      version: "1.1",
      canvas: { width: 1000, height: 700 },
      certificate: {
        textLayers: [
          {
            id: "name",
            x: 100,
            y: 200,
            xPercent: 0.1,
            yPercent: 0.2,
            fontSize: 40,
            color: "#000000",
            fontWeight: "bold",
            fontFamily: "Open Sans",
          },
        ],
        photoLayers: [
          {
            id: "sig",
            type: "signature",
            src: "https://sb.local/storage/v1/object/public/templates/photo_layers/a/sig.png",
            x: 10,
            y: 10,
            width: 100,
            height: 50,
            xPercent: 0.01,
            yPercent: 0.01,
            widthPercent: 0.1,
            heightPercent: 0.05,
            zIndex: 1,
            fitMode: "contain",
            maintainAspectRatio: true,
            opacity: 1,
            rotation: 0,
          },
        ],
        qrLayers: [],
      },
      pdfBackground: {
        certificate: {
          url: "https://sb.local/storage/v1/object/public/templates/bg.pdf",
          page: 0,
        },
        score: {
          url: "https://sb.local/storage/v1/object/public/templates/bg.pdf",
          page: 1,
        },
      },
      lastSavedAt: "2026-01-01T00:00:00.000Z",
    };

    const urls = collectLayoutAssetUrls(original);
    expect(urls).toEqual([
      "https://sb.local/storage/v1/object/public/templates/photo_layers/a/sig.png",
      "https://sb.local/storage/v1/object/public/templates/bg.pdf",
    ]);

    const cloned = cloneLayoutConfig(
      original,
      (url) => url.replace("templates/", "templates/copy_"),
      "2026-12-06T00:00:00.000Z",
    );

    expect(cloned?.certificate?.photoLayers?.[0].src).toBe(
      "https://sb.local/storage/v1/object/public/templates/copy_photo_layers/a/sig.png",
    );
    expect(cloned?.pdfBackground?.certificate?.url).toBe(
      "https://sb.local/storage/v1/object/public/templates/copy_bg.pdf",
    );
    expect(cloned?.pdfBackground?.score?.url).toBe(
      "https://sb.local/storage/v1/object/public/templates/copy_bg.pdf",
    );
    expect(cloned?.lastSavedAt).toBe("2026-12-06T00:00:00.000Z");

    // Mutating the clone must never touch the original.
    cloned!.certificate!.textLayers[0].fontSize = 18;
    expect(original.certificate!.textLayers[0].fontSize).toBe(40);
    expect(original.pdfBackground!.certificate!.url).toBe(
      "https://sb.local/storage/v1/object/public/templates/bg.pdf",
    );
  });
});
