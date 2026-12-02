import { describe, expect, it } from "vitest";
import { getSiteUrl } from "./site-url";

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
