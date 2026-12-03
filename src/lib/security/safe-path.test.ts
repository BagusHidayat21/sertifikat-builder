import path from "path";
import { describe, expect, it } from "vitest";
import { IMAGE_EXT, safeFileName, safeJoin, safeStoragePath } from "./safe-path";

describe("safeFileName", () => {
  it.each(["cert.png", "a", "x_1-2.v3.jpeg"])("accepts %s", (name) => {
    expect(safeFileName(name)).toBe(name);
  });

  it.each([
    "../etc/passwd",
    "..",
    "a..b.png",
    "folder/x.png",
    ".hidden",
    "-dash.png",
    "",
    "a".repeat(152),
    "with space.png",
  ])("rejects %j", (name) => {
    expect(safeFileName(name)).toBeNull();
  });

  it("rejects non-strings", () => {
    expect(safeFileName(undefined)).toBeNull();
    expect(safeFileName(42)).toBeNull();
    expect(safeFileName({ name: "x.png" })).toBeNull();
  });
});

describe("safeJoin", () => {
  const base = path.resolve("/srv/uploads");

  it("joins a safe name inside the base directory", () => {
    expect(safeJoin(base, "cert.png")).toBe(path.join(base, "cert.png"));
  });

  it("refuses names that would escape the base directory", () => {
    expect(safeJoin(base, "../secret.png")).toBeNull();
    expect(safeJoin(base, "/etc/passwd")).toBeNull();
    expect(safeJoin(base, "..")).toBeNull();
  });
});

describe("safeStoragePath", () => {
  it.each(["x.png", "folder/x.png", "a/b_c/d-1.webp"])("accepts %s", (p) => {
    expect(safeStoragePath(p)).toBe(p);
  });

  it.each(["/x.png", "../x.png", "a/../x.png", "a//x.png", "a/.b/x.png", "folder/", ""])(
    "rejects %j",
    (p) => {
      expect(safeStoragePath(p)).toBeNull();
    },
  );
});

describe("IMAGE_EXT", () => {
  it("matches image extensions case-insensitively", () => {
    expect(IMAGE_EXT.test("a.PNG")).toBe(true);
    expect(IMAGE_EXT.test("a.jpeg")).toBe(true);
    expect(IMAGE_EXT.test("a.svg")).toBe(false);
    expect(IMAGE_EXT.test("a.png.exe")).toBe(false);
  });
});
