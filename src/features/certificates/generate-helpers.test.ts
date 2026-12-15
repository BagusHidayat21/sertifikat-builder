import { describe, expect, it } from "vitest";
import { ImageLoadError } from "@/lib/render/utils/image-loader";
import {
  excelCellText,
  isBatchFatal,
  SYSTEM_COLUMNS,
  UploadRejectedError,
} from "./generate-helpers";

describe("SYSTEM_COLUMNS", () => {
  it("contains standard recipient and certificate system columns", () => {
    for (const col of [
      "member_id",
      "name",
      "certificate_no",
      "issue_date",
      "expired_date",
      "email",
      "organization",
    ]) {
      expect(SYSTEM_COLUMNS.has(col)).toBe(true);
    }
    expect(SYSTEM_COLUMNS.has("jabatan")).toBe(false);
  });
});

describe("excelCellText", () => {
  it("returns trimmed text or empty string for non-ISO values", () => {
    expect(excelCellText(null, "DD MMMM YYYY")).toBe("");
    expect(excelCellText(undefined, "DD MMMM YYYY")).toBe("");
    expect(excelCellText("  Budi Santoso  ", "DD MMMM YYYY")).toBe("Budi Santoso");
    expect(excelCellText(92, "DD MMMM YYYY")).toBe("92");
  });

  it("formats valid YYYY-MM-DD ISO dates using the requested dateFormat", () => {
    expect(excelCellText("2026-12-15", "dd-indonesian-yyyy")).toBe("15 Desember 2026");
    expect(excelCellText(" 2026-01-05 ", "yyyy-mm-dd")).toBe("2026-01-05");
  });
});

describe("isBatchFatal", () => {
  it("flags 401/403/503 upload rejections and 503 image load errors as fatal", () => {
    expect(isBatchFatal(new UploadRejectedError(401))).toBe(true);
    expect(isBatchFatal(new UploadRejectedError(403))).toBe(true);
    expect(isBatchFatal(new UploadRejectedError(503))).toBe(true);
    expect(isBatchFatal(new ImageLoadError("Image server down", 503))).toBe(true);
  });

  it("treats non-fatal status codes and generic errors as recoverable per row", () => {
    expect(isBatchFatal(new UploadRejectedError(400))).toBe(false);
    expect(isBatchFatal(new ImageLoadError("Missing photo", 404))).toBe(false);
    expect(isBatchFatal(new Error("Network blip"))).toBe(false);
  });
});
