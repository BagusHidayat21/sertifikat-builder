import { describe, expect, it } from "vitest";
import type { QRCodeLayerConfig } from "@/types/template-layout";
import {
  buildCheckNumberLayerBelowQR,
  hasCheckNumberTextLayer,
  replaceSystemPreviewTokens,
} from "./system-variables";

describe("replaceSystemPreviewTokens", () => {
  it("replaces built-in system tokens with realistic sample values", () => {
    expect(replaceSystemPreviewTokens("Kode: {check_number}")).toBe("Kode: VSDFFESZV3");
    expect(replaceSystemPreviewTokens("{verify_url}")).toBe("certivo.cloud/verify/VSDFFESZV3");
    expect(replaceSystemPreviewTokens("No. {certificate_no}")).toBe("No. CERT/2026/0001");
  });

  it("leaves unknown custom placeholders untouched", () => {
    expect(replaceSystemPreviewTokens("Nilai: {custom_score}")).toBe("Nilai: {custom_score}");
    expect(replaceSystemPreviewTokens("Plain text")).toBe("Plain text");
  });
});

describe("hasCheckNumberTextLayer", () => {
  it("detects exact id, defaultText token, and richText token", () => {
    expect(hasCheckNumberTextLayer([{ id: "check_number" }])).toBe(true);
    expect(hasCheckNumberTextLayer([{ id: "kode", defaultText: "ID: {check_number}" }])).toBe(true);
    expect(hasCheckNumberTextLayer([{ id: "kode", richText: [{ text: "{check_number}" }] }])).toBe(
      true,
    );
    expect(hasCheckNumberTextLayer([{ id: "name", defaultText: "{name}" }])).toBe(false);
  });
});

describe("buildCheckNumberLayerBelowQR", () => {
  it("positions a centered read-only {check_number} label directly underneath the QR", () => {
    const qr: QRCodeLayerConfig = {
      id: "qr_verify",
      type: "qr_code",
      qrData: "{{CERTIFICATE_URL}}",
      x: 1680,
      y: 1088,
      xPercent: 0.84,
      yPercent: 0.77,
      width: 200,
      height: 200,
      widthPercent: 0.1,
      heightPercent: 200 / 1414,
      foregroundColor: "#1f1f1f",
      backgroundColor: "#FFFFFF",
      zIndex: 50,
      opacity: 1,
      rotation: 0,
      maintainAspectRatio: true,
    };

    const layer = buildCheckNumberLayerBelowQR(qr, { width: 2000, height: 1414 });
    expect(layer.id).toBe("check_number");
    expect(layer.defaultText).toBe("{check_number}");
    expect(layer.useDefaultText).toBe(true);
    expect(layer.textAlign).toBe("center");
    expect(layer.xPercent).toBeCloseTo(0.89, 2);
    expect(layer.yPercent).toBeGreaterThan(qr.yPercent! + qr.heightPercent!);
    expect(layer.yPercent).toBeLessThanOrEqual(0.96);
  });
});
