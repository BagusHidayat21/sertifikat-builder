import { describe, expect, it } from "vitest";
import { storagePathsOf } from "./storage-paths";

const BASE = "https://supabase.example/storage/v1/object/public/certificates/";

describe("storagePathsOf", () => {
  it("gives the bucket paths of a certificate's file URLs, once each", () => {
    expect(
      storagePathsOf([
        `${BASE}abc_cert.png`,
        `${BASE}preview/abc_score.webp?t=1`,
        `${BASE}abc_cert.png`,
        null,
        undefined,
      ]),
    ).toEqual(["abc_cert.png", "preview/abc_score.webp"]);
  });

  it("ignores other buckets, relative paths and traversal", () => {
    expect(
      storagePathsOf([
        "https://supabase.example/storage/v1/object/public/templates/x.png",
        "abc_cert.png",
        `${BASE}../templates/x.png`,
        `${BASE}%2E%2E/templates/x.png`,
        `${BASE}a//b.png`,
      ]),
    ).toEqual([]);
  });
});
