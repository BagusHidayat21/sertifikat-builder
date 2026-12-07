import { describe, expect, it, vi } from "vitest";
import { cleanupReplacedFiles, deleteCertificateSafely } from "./delete-certificate";

const BASE = "https://supabase.example/storage/v1/object/public/certificates/";
const SIGN_BASE = "https://supabase.example/storage/v1/object/sign/certificates/";

describe("deleteCertificateSafely", () => {
  it("removes Storage files first and then deletes the DB row on success", async () => {
    const order: string[] = [];
    const removeFiles = vi.fn(async (paths: string[]) => {
      order.push(`storage:${paths.join(",")}`);
      return { error: null };
    });
    const deleteRow = vi.fn(async () => {
      order.push("db");
      return { error: null };
    });

    const result = await deleteCertificateSafely({ removeFiles, deleteRow }, [
      `${BASE}abc_cert.png`,
      `${SIGN_BASE}preview/abc_score.webp?token=t1`,
      "abc.pdf",
      "https://supabase.example/storage/v1/object/public/templates/other.png",
      null,
    ]);

    expect(result).toEqual({
      ok: true,
      status: "deleted",
      deletedPaths: ["abc_cert.png", "preview/abc_score.webp", "abc.pdf"],
    });
    expect(order).toEqual(["storage:abc_cert.png,preview/abc_score.webp,abc.pdf", "db"]);
    expect(removeFiles).toHaveBeenCalledTimes(1);
    expect(deleteRow).toHaveBeenCalledTimes(1);
  });

  it("aborts DB deletion when storage removal fails so no orphan files are left", async () => {
    const removeFiles = vi.fn(async () => ({ error: "Storage unavailable" }));
    const deleteRow = vi.fn(async () => ({ error: null }));

    const result = await deleteCertificateSafely({ removeFiles, deleteRow }, [
      `${BASE}abc_cert.png`,
      `${BASE}abc_cert.webp`,
    ]);

    expect(result).toEqual({
      ok: false,
      status: "storage_failed",
      failedPaths: ["abc_cert.png", "abc_cert.webp"],
      error: "Storage unavailable",
    });
    expect(removeFiles).toHaveBeenCalledWith(["abc_cert.png", "abc_cert.webp"]);
    expect(deleteRow).not.toHaveBeenCalled();
  });

  it("reports partial failure honestly when files were removed but DB deletion fails", async () => {
    const removeFiles = vi.fn(async () => ({ error: null }));
    const deleteRow = vi.fn(async () => ({ error: "DB timeout" }));

    const result = await deleteCertificateSafely({ removeFiles, deleteRow }, [
      `${BASE}abc_cert.png`,
    ]);

    expect(result).toEqual({
      ok: false,
      status: "partial",
      deletedPaths: ["abc_cert.png"],
      error: "DB timeout",
    });
  });

  it("skips storage removal when certificate has no valid certificates-bucket files", async () => {
    const removeFiles = vi.fn(async () => ({ error: null }));
    const deleteRow = vi.fn(async () => ({ error: null }));

    const result = await deleteCertificateSafely({ removeFiles, deleteRow }, [
      null,
      undefined,
      "https://supabase.example/storage/v1/object/public/templates/tpl.png",
    ]);

    expect(result).toEqual({
      ok: true,
      status: "deleted",
      deletedPaths: [],
    });
    expect(removeFiles).not.toHaveBeenCalled();
    expect(deleteRow).toHaveBeenCalledTimes(1);
  });

  it("returns db_failed when certificate has no files and DB deletion fails", async () => {
    const removeFiles = vi.fn(async () => ({ error: null }));
    const deleteRow = vi.fn(async () => ({ error: "Constraint error" }));

    const result = await deleteCertificateSafely({ removeFiles, deleteRow }, [null]);

    expect(result).toEqual({
      ok: false,
      status: "db_failed",
      error: "Constraint error",
    });
    expect(removeFiles).not.toHaveBeenCalled();
  });
});

describe("cleanupReplacedFiles", () => {
  it("removes only old paths replaced by new URLs", async () => {
    const removeFiles = vi.fn(async () => ({ error: null }));

    const result = await cleanupReplacedFiles(
      removeFiles,
      [`${BASE}v1_cert.png`, `${BASE}v1_cert.webp`, `${BASE}shared.pdf`],
      [`${BASE}v2_cert.png`, `${BASE}v2_cert.webp`, `${BASE}shared.pdf?v=2`],
    );

    expect(result).toEqual({
      ok: true,
      removedPaths: ["v1_cert.png", "v1_cert.webp"],
      failedPaths: [],
    });
    expect(removeFiles).toHaveBeenCalledWith(["v1_cert.png", "v1_cert.webp"]);
  });

  it("skips removal when no file paths changed", async () => {
    const removeFiles = vi.fn(async () => ({ error: null }));

    const result = await cleanupReplacedFiles(
      removeFiles,
      [`${BASE}abc_cert.png`],
      [`${BASE}abc_cert.png`],
    );

    expect(result).toEqual({
      ok: true,
      removedPaths: [],
      failedPaths: [],
    });
    expect(removeFiles).not.toHaveBeenCalled();
  });

  it("reports failedPaths when old file removal fails", async () => {
    const removeFiles = vi.fn(async () => ({ error: "Network error" }));

    const result = await cleanupReplacedFiles(
      removeFiles,
      [`${BASE}old_cert.png`],
      [`${BASE}new_cert.png`],
    );

    expect(result).toEqual({
      ok: false,
      removedPaths: [],
      failedPaths: ["old_cert.png"],
      error: "Network error",
    });
  });
});
