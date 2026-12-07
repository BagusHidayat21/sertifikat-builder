import { describe, expect, it } from "vitest";
import { replacedStoragePaths, storagePathOf, storagePathsOf } from "./storage-paths";

const PUBLIC_BASE = "https://supabase.example/storage/v1/object/public/certificates/";
const SIGN_BASE = "https://supabase.example/storage/v1/object/sign/certificates/";
const AUTH_BASE = "https://supabase.example/storage/v1/object/authenticated/certificates/";
const RENDER_BASE = "https://supabase.example/storage/v1/render/image/public/certificates/";

describe("storagePathOf", () => {
  it("extracts paths from public, signed, authenticated, and render URLs of certificates bucket", () => {
    expect(storagePathOf(`${PUBLIC_BASE}abc_cert.png`)).toBe("abc_cert.png");
    expect(storagePathOf(`${PUBLIC_BASE}preview/abc_score.webp?v=123#top`)).toBe(
      "preview/abc_score.webp",
    );
    expect(storagePathOf(`${SIGN_BASE}abc_cert.pdf?token=secret-jwt`)).toBe("abc_cert.pdf");
    expect(storagePathOf(`${AUTH_BASE}folder/my%20cert.png`)).toBe("folder/my cert.png");
    expect(storagePathOf(`${RENDER_BASE}abc_cert.png?width=800`)).toBe("abc_cert.png");
    expect(storagePathOf("/storage/v1/object/public/certificates/abc_cert.png")).toBe(
      "abc_cert.png",
    );
  });

  it("accepts safe relative paths inside certificates bucket", () => {
    expect(storagePathOf("abc_cert.png")).toBe("abc_cert.png");
    expect(storagePathOf("preview/abc_score.webp?v=1")).toBe("preview/abc_score.webp");
    expect(storagePathOf("certificates/abc_cert.png")).toBe("abc_cert.png");
    expect(storagePathOf("/certificates/preview/abc_score.webp")).toBe("preview/abc_score.webp");
  });

  it("rejects other buckets, arbitrary URLs, data URLs, local public paths, traversal, and empty values", () => {
    const rejected: unknown[] = [
      null,
      undefined,
      "",
      "   ",
      123,
      {},
      "https://supabase.example/storage/v1/object/public/templates/x.png",
      "https://supabase.example/storage/v1/object/sign/templates/x.png?token=1",
      "https://supabase.example/storage/v1/object/public/tenants/logo.png",
      "https://supabase.example/storage/v1/object/public/profile/avatar.png",
      "templates/x.png",
      "tenants/logo.png",
      "profile/avatar.png",
      "/templates/x.png",
      "/generate/legacy.png",
      "https://evil.example/certificates/abc_cert.png",
      "//evil.example/storage/v1/object/public/certificates/abc_cert.png",
      "data:image/png;base64,AAAA",
      "blob:https://example.com/1234",
      "certificates/",
      "/certificates/",
      `${PUBLIC_BASE}../templates/x.png`,
      `${PUBLIC_BASE}%2E%2E/templates/x.png`,
      `${PUBLIC_BASE}a//b.png`,
      `${PUBLIC_BASE}./abc_cert.png`,
      "../templates/x.png",
      "a\\b.png",
      "abc\0.png",
      `${PUBLIC_BASE}%E0%A4%A`,
    ];

    for (const input of rejected) {
      expect(storagePathOf(input)).toBeNull();
    }
  });
});

describe("storagePathsOf", () => {
  it("deduplicates normalized paths across mixed valid URLs and relative paths", () => {
    expect(
      storagePathsOf([
        `${PUBLIC_BASE}abc_cert.png`,
        `${SIGN_BASE}abc_cert.png?token=xyz`,
        "preview/abc_score.webp?v=2",
        "https://supabase.example/storage/v1/object/public/templates/skip.png",
        null,
        undefined,
        "",
      ]),
    ).toEqual(["abc_cert.png", "preview/abc_score.webp"]);
  });
});

describe("replacedStoragePaths", () => {
  it("returns only paths removed or replaced by different files", () => {
    expect(
      replacedStoragePaths(
        [
          `${PUBLIC_BASE}old_cert.png`,
          `${PUBLIC_BASE}same_thumb.webp`,
          `${PUBLIC_BASE}old_score.png`,
          "https://supabase.example/storage/v1/object/public/templates/not-ours.png",
        ],
        [`${PUBLIC_BASE}new_cert.png`, `${SIGN_BASE}same_thumb.webp?token=fresh`, null],
      ),
    ).toEqual(["old_cert.png", "old_score.png"]);
  });

  it("returns empty array when paths stay the same with cache-busting query params", () => {
    expect(
      replacedStoragePaths(
        [`${PUBLIC_BASE}abc_cert.png`],
        [`${PUBLIC_BASE}abc_cert.png?v=1700000000`],
      ),
    ).toEqual([]);
  });
});
