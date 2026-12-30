import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { buildMidtransCorePayload, parseMidtransCoreResponse } from "./midtrans-core";
import { mapMidtransStatus, verifyMidtransSignature } from "./midtrans-helpers";

describe("verifyMidtransSignature", () => {
  it("accepts a valid SHA-512 signature and rejects tampered payloads", () => {
    const serverKey = "SB-Mid-server-test-key";
    const sig = createHash("sha512")
      .update(`TOP-123200111000.00${serverKey}`)
      .digest("hex");

    expect(verifyMidtransSignature("TOP-123", "200", "111000.00", sig, serverKey)).toBe(true);
    expect(verifyMidtransSignature("TOP-123", "200", "50000.00", sig, serverKey)).toBe(false);
    expect(verifyMidtransSignature("TOP-123", "200", "111000.00", "bad", serverKey)).toBe(false);
    expect(verifyMidtransSignature("", "200", "111000.00", sig, serverKey)).toBe(false);
  });
});

describe("mapMidtransStatus", () => {
  it("maps Midtrans statuses cleanly", () => {
    expect(mapMidtransStatus("settlement")).toBe("paid");
    expect(mapMidtransStatus("capture", "accept")).toBe("paid");
    expect(mapMidtransStatus("capture", "challenge")).toBe("pending");
    expect(mapMidtransStatus("expire")).toBe("expired");
    expect(mapMidtransStatus("cancel")).toBe("failed");
    expect(mapMidtransStatus("deny")).toBe("failed");
    expect(mapMidtransStatus("pending")).toBe("pending");
  });
});

describe("buildMidtransCorePayload", () => {
  const base = {
    orderNo: "TOP-20261228-ABCD1234",
    totalMinor: 111_783,
    taxMinor: 11_000,
    gatewayFeeMinor: 783,
    taxLabel: "PPN 11%",
    description: "Certivo Credits",
    customerName: "Test User",
    customerEmail: "test@example.com",
    returnUrl: "http://localhost:3000/org/acme/billing",
  };

  it("builds valid payloads with balanced item_details for qris, va, and ewallet", () => {
    const qris = buildMidtransCorePayload({ ...base, method: "qris" });
    expect(qris.payment_type).toBe("qris");
    const items = qris.item_details as Array<{ price: number; quantity: number }>;
    expect(items.reduce((sum, i) => sum + i.price * i.quantity, 0)).toBe(base.totalMinor);

    expect(buildMidtransCorePayload({ ...base, method: "va", vaBank: "bca" }).payment_type).toBe(
      "bank_transfer",
    );
    expect(
      buildMidtransCorePayload({ ...base, method: "va", vaBank: "mandiri" }).payment_type,
    ).toBe("echannel");
    expect(
      buildMidtransCorePayload({ ...base, method: "va", vaBank: "permata" }).bank_transfer,
    ).toEqual({ bank: "permata" });
    expect(
      buildMidtransCorePayload({ ...base, method: "ewallet", ewalletChannel: "gopay" })
        .payment_type,
    ).toBe("gopay");
    expect(
      buildMidtransCorePayload({ ...base, method: "ewallet", ewalletChannel: "shopeepay" })
        .payment_type,
    ).toBe("shopeepay");
  });
});

describe("parseMidtransCoreResponse", () => {
  it("extracts QR, VA, Permata, Mandiri bill, and deeplink fields", () => {
    const qris = parseMidtransCoreResponse(
      {
        expiry_time: "2026-12-28 10:15:00",
        actions: [{ name: "generate-qr-code-v2", url: "https://example.com/qr.png" }],
      },
      { orderNo: "TOP-1", method: "qris", totalMinor: 111_783, creditAmountMinor: 100_000, qrDataUrl: "data:image/png;base64,abc" },
    );
    expect(qris.qrDataUrl).toBe("data:image/png;base64,abc");
    expect(qris.qrImageUrl).toBe("https://example.com/qr.png");
    expect(qris.channelLabel).toBe("QRIS");

    const bca = parseMidtransCoreResponse(
      { va_numbers: [{ bank: "bca", va_number: "1234567890" }] },
      { orderNo: "TOP-2", method: "va", vaBank: "bca", totalMinor: 115_440, creditAmountMinor: 100_000 },
    );
    expect(bca.vaNumber).toBe("1234567890");
    expect(bca.channelLabel).toBe("BCA Virtual Account");

    const permata = parseMidtransCoreResponse(
      { permata_va_number: "99887766" },
      { orderNo: "TOP-3", method: "va", vaBank: "permata", totalMinor: 115_440, creditAmountMinor: 100_000 },
    );
    expect(permata.vaNumber).toBe("99887766");

    const mandiri = parseMidtransCoreResponse(
      { biller_code: "70012", bill_key: "999888777" },
      { orderNo: "TOP-4", method: "va", vaBank: "mandiri", totalMinor: 115_440, creditAmountMinor: 100_000 },
    );
    expect(mandiri.billerCode).toBe("70012");
    expect(mandiri.billKey).toBe("999888777");
    expect(mandiri.channelLabel).toBe("Mandiri Bill");

    const gopay = parseMidtransCoreResponse(
      {
        actions: [
          { name: "generate-qr-code", url: "https://example.com/gopay-qr.png" },
          { name: "deeplink-redirect", url: "gojek://gopay/merchanttransfer" },
        ],
      },
      { orderNo: "TOP-5", method: "ewallet", ewalletChannel: "gopay", totalMinor: 113_266, creditAmountMinor: 100_000 },
    );
    expect(gopay.qrImageUrl).toBe("https://example.com/gopay-qr.png");
    expect(gopay.deeplinkUrl).toBe("gojek://gopay/merchanttransfer");
    expect(gopay.channelLabel).toBe("GoPay");
  });
});
