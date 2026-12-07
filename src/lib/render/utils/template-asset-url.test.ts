import { describe, expect, it } from "vitest";
import {
  filterPhotoLayers,
  hasSignatureLayers,
  proxiedTemplateAssetUrl,
} from "./template-asset-url";

describe("proxiedTemplateAssetUrl", () => {
  const OWN = "https://supabase-certify.ubig.web.id";

  it("rewrites public templates-bucket URLs on our Supabase to /api/template-image", () => {
    expect(
      proxiedTemplateAssetUrl(
        `${OWN}/storage/v1/object/public/templates/signatures/ttd-fatkul-amri-stempel.png`,
        OWN,
      ),
    ).toBe("/api/template-image?path=signatures%2Fttd-fatkul-amri-stempel.png&bucket=templates");
  });

  it("also rewrites *.supabase.co templates-bucket URLs", () => {
    expect(
      proxiedTemplateAssetUrl(
        "https://abc.supabase.co/storage/v1/object/public/templates/ttd.png",
        OWN,
      ),
    ).toBe("/api/template-image?path=ttd.png&bucket=templates");
  });

  it("leaves data URLs, other buckets, relative paths, and external URLs unchanged", () => {
    const unchanged = [
      "data:image/png;base64,iVBORw0KGgo=",
      "blob:https://certify.local/123",
      "/api/template-image?path=x.png&bucket=templates",
      `${OWN}/storage/v1/object/public/certificates/abc_cert.png`,
      "https://other.example/storage/v1/object/public/templates/x.png",
    ];
    for (const url of unchanged) {
      expect(proxiedTemplateAssetUrl(url, OWN)).toBe(url);
    }
  });
});

describe("filterPhotoLayers & hasSignatureLayers", () => {
  const layers = [
    { id: "ttd_dirut", type: "signature", visible: true },
    { id: "ttd_hidden", type: "signature", visible: false },
    { id: "logo", type: "logo" },
    { id: "deco_hidden", type: "decoration", visible: false },
  ];

  it("keeps visible signatures and other visible layers when includeSignatures is true", () => {
    expect(filterPhotoLayers(layers, true).map((l) => l.id)).toEqual(["ttd_dirut", "logo"]);
  });

  it("omits signature layers while keeping non-signature visible layers when includeSignatures is false", () => {
    expect(filterPhotoLayers(layers, false).map((l) => l.id)).toEqual(["logo"]);
  });

  it("detects visible signature layers across front and back", () => {
    expect(hasSignatureLayers({ certificate: { photoLayers: layers } })).toBe(true);
    expect(
      hasSignatureLayers({
        certificate: { photoLayers: [{ type: "logo" }] },
        score: { photoLayers: [{ type: "signature" }] },
      }),
    ).toBe(true);
    expect(
      hasSignatureLayers({
        certificate: { photoLayers: [{ type: "signature", visible: false }] },
        score: { photoLayers: [{ type: "decoration" }] },
      }),
    ).toBe(false);
    expect(hasSignatureLayers(null)).toBe(false);
  });
});
