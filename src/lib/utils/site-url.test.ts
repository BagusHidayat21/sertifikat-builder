import { afterEach, describe, expect, it, vi } from "vitest";
import { certificateOrigin, getSiteUrl } from "./site-url";

describe("getSiteUrl", () => {
  it("returns the origin without a trailing slash", () => {
    expect(getSiteUrl("https://certify.example.com/")).toBe("https://certify.example.com");
    expect(getSiteUrl("https://certify.example.com/some/path")).toBe("https://certify.example.com");
  });

  it("falls back to localhost for missing or unsafe values", () => {
    expect(getSiteUrl("")).toBe("http://localhost:3000");
    expect(getSiteUrl("not a url")).toBe("http://localhost:3000");
    expect(getSiteUrl("javascript:alert(1)")).toBe("http://localhost:3000");
  });
});

describe("certificateOrigin", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("uses the configured public URL, not the machine the issue ran on", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://sertifikat.example.com/");
    expect(certificateOrigin()).toBe("https://sertifikat.example.com");
  });

  it("is empty on the server when nothing is configured", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    expect(certificateOrigin()).toBe("");
  });
});
