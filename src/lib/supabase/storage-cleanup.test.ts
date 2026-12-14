import { describe, expect, it, vi } from "vitest";
import {
  bucketStoragePathOf,
  bucketStoragePathsOf,
  cleanupUnusedProfileFiles,
  cleanupUnusedTemplateFiles,
  cleanupUnusedTenantFiles,
  collectTemplateStoragePaths,
  isProtectedTemplateAssetPath,
  replacedBucketStoragePaths,
  type StorageCleanupClient,
} from "./storage-cleanup";

const HOST = "https://supabase-certify.example";

function makeClient(options: {
  rows?: unknown[];
  selectError?: string | null;
  removeError?: string | null;
}) {
  const remove = vi.fn().mockResolvedValue({
    error: options.removeError ? { message: options.removeError } : null,
  });
  const range = vi.fn().mockResolvedValue({
    data: options.selectError ? null : (options.rows ?? []),
    error: options.selectError ? { message: options.selectError } : null,
  });
  const select = vi.fn().mockReturnValue({ range });
  const from = vi.fn().mockReturnValue({ select });
  const storageFrom = vi.fn().mockReturnValue({ remove });

  const client: StorageCleanupClient = {
    from,
    storage: { from: storageFrom },
  };
  return { client, remove, from, storageFrom };
}

describe("bucketStoragePathOf", () => {
  it("extracts paths strictly for the requested bucket", () => {
    expect(
      bucketStoragePathOf("profile", `${HOST}/storage/v1/object/public/profile/avatar-123.jpg?v=1`),
    ).toBe("avatar-123.jpg");
    expect(
      bucketStoragePathOf("tenants", `${HOST}/storage/v1/object/public/tenants/logos/abc_logo.png`),
    ).toBe("logos/abc_logo.png");
    expect(
      bucketStoragePathOf("templates", `${HOST}/storage/v1/object/public/templates/a_tpl.png`),
    ).toBe("a_tpl.png");
    expect(bucketStoragePathOf("templates", "photo_layers/t1/photo_1.png")).toBe(
      "photo_layers/t1/photo_1.png",
    );
    expect(bucketStoragePathOf("templates", "templates/a_tpl.png")).toBe("a_tpl.png");
  });

  it("rejects external URLs, other buckets, local public assets, and traversal", () => {
    const cases: Array<[Parameters<typeof bucketStoragePathOf>[0], unknown]> = [
      ["profile", "https://lh3.googleusercontent.com/a/avatar=s96-c"],
      ["profile", `${HOST}/storage/v1/object/public/tenants/logos/a.png`],
      ["tenants", `${HOST}/storage/v1/object/public/profile/avatar.jpg`],
      ["templates", "/template/thumbnails/t1_main_thumb_320x240.webp"],
      ["templates", `${HOST}/storage/v1/object/public/certificates/abc.png`],
      ["templates", "certificates/abc.png"],
      ["templates", "../profile/avatar.jpg"],
      ["templates", `${HOST}/storage/v1/object/public/templates/%2e%2e/secret.png`],
      ["templates", "data:image/png;base64,AAAA"],
      ["templates", "blob:https://example.com/uuid"],
      ["templates", "//evil.example/storage/v1/object/public/templates/a.png"],
      ["templates", null],
      ["templates", ""],
    ];

    for (const [bucket, input] of cases) {
      expect(bucketStoragePathOf(bucket, input)).toBeNull();
    }
  });
});

describe("replacedBucketStoragePaths", () => {
  it("returns only paths no longer present in nextValues", () => {
    expect(
      replacedBucketStoragePaths(
        "tenants",
        [
          `${HOST}/storage/v1/object/public/tenants/logos/old.png`,
          `${HOST}/storage/v1/object/public/tenants/cover/same.jpg`,
        ],
        [
          `${HOST}/storage/v1/object/public/tenants/logos/new.png`,
          `${HOST}/storage/v1/object/public/tenants/cover/same.jpg?v=2`,
        ],
      ),
    ).toEqual(["logos/old.png"]);
  });

  it("deduplicates paths in bucketStoragePathsOf", () => {
    expect(
      bucketStoragePathsOf("templates", [
        `${HOST}/storage/v1/object/public/templates/a.png`,
        "a.png",
        "templates/a.png",
      ]),
    ).toEqual(["a.png"]);
  });
});

describe("collectTemplateStoragePaths & protection", () => {
  it("collects columns, photoLayers (src + storagePath), and pdfBackground URLs", () => {
    const paths = collectTemplateStoragePaths({
      image_path: "front.png",
      preview_image_path: "/template/local-preview.png",
      certificate_image_url: `${HOST}/storage/v1/object/public/templates/cert.png`,
      score_image_url: `${HOST}/storage/v1/object/public/templates/score.png`,
      layout_config: {
        certificate: {
          photoLayers: [
            {
              src: `${HOST}/storage/v1/object/public/templates/photo_layers/t1/p1.png`,
              storagePath: "photo_layers/t1/p1.png",
            },
            {
              src: `${HOST}/storage/v1/object/public/templates/signatures/ttd.png`,
              storagePath: "signatures/ttd.png",
            },
          ],
        },
        score: {
          photoLayers: [
            { src: `${HOST}/storage/v1/object/public/templates/photo_layers/t1/p2.png` },
          ],
        },
        pdfBackground: {
          certificate: { url: `${HOST}/storage/v1/object/public/templates/bg.pdf` },
          score: { url: `${HOST}/storage/v1/object/public/templates/bg.pdf` },
        },
      },
    });

    expect(paths).toEqual([
      "front.png",
      "cert.png",
      "score.png",
      "photo_layers/t1/p1.png",
      "signatures/ttd.png",
      "photo_layers/t1/p2.png",
      "bg.pdf",
    ]);
  });

  it("protects shared signatures, qr, and expired overlay assets", () => {
    expect(isProtectedTemplateAssetPath("signatures/ttd-fatkul.png")).toBe(true);
    expect(isProtectedTemplateAssetPath("qr/QR.png")).toBe(true);
    expect(isProtectedTemplateAssetPath("expired.png")).toBe(true);
    expect(isProtectedTemplateAssetPath("photo_layers/t1/p1.png")).toBe(false);
    expect(isProtectedTemplateAssetPath("abc_tpl.png")).toBe(false);
  });
});

describe("cleanupUnusedTemplateFiles", () => {
  it("removes only unreferenced, non-protected files", async () => {
    const { client, remove, storageFrom } = makeClient({
      rows: [
        {
          certificate_image_url: `${HOST}/storage/v1/object/public/templates/shared.png`,
          layout_config: {
            pdfBackground: {
              certificate: { url: `${HOST}/storage/v1/object/public/templates/shared.pdf` },
            },
          },
        },
      ],
    });

    const result = await cleanupUnusedTemplateFiles(client, [
      "shared.png",
      "shared.pdf",
      "signatures/ttd-a.png",
      "orphan_tpl.png",
      "photo_layers/t1/old.png",
    ]);

    expect(result).toEqual({
      removed: ["orphan_tpl.png", "photo_layers/t1/old.png"],
      skipped: ["signatures/ttd-a.png", "shared.png", "shared.pdf"],
      error: null,
    });
    expect(storageFrom).toHaveBeenCalledWith("templates");
    expect(remove).toHaveBeenCalledWith(["orphan_tpl.png", "photo_layers/t1/old.png"]);
  });

  it("fails safe and deletes nothing when reference lookup fails", async () => {
    const { client, remove } = makeClient({ selectError: "db unavailable" });

    const result = await cleanupUnusedTemplateFiles(client, ["orphan_tpl.png"]);
    expect(result).toEqual({
      removed: [],
      skipped: ["orphan_tpl.png"],
      error: "db unavailable",
    });
    expect(remove).not.toHaveBeenCalled();
  });
});

describe("cleanupUnusedTenantFiles & cleanupUnusedProfileFiles", () => {
  it("skips tenant logos still used by another tenant and removes unused ones", async () => {
    const { client, remove, storageFrom } = makeClient({
      rows: [{ logo_url: `${HOST}/storage/v1/object/public/tenants/logos/still-used.png` }],
    });

    const result = await cleanupUnusedTenantFiles(client, [
      "logos/still-used.png",
      "logos/replaced.png",
    ]);
    expect(result).toEqual({
      removed: ["logos/replaced.png"],
      skipped: ["logos/still-used.png"],
      error: null,
    });
    expect(storageFrom).toHaveBeenCalledWith("tenants");
    expect(remove).toHaveBeenCalledWith(["logos/replaced.png"]);
  });

  it("removes replaced profile avatar when no profile references it", async () => {
    const { client, remove, storageFrom } = makeClient({
      rows: [{ avatar_url: `${HOST}/storage/v1/object/public/profile/avatar-new.jpg` }],
    });

    const result = await cleanupUnusedProfileFiles(client, ["avatar-old.jpg"]);
    expect(result).toEqual({
      removed: ["avatar-old.jpg"],
      skipped: [],
      error: null,
    });
    expect(storageFrom).toHaveBeenCalledWith("profile");
    expect(remove).toHaveBeenCalledWith(["avatar-old.jpg"]);
  });
});
