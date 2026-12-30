import { describe, expect, it } from "vitest";
import { formatPayPalAmount, mapPayPalEventStatus } from "./paypal-helpers";

describe("formatPayPalAmount", () => {
  it("formats cents as fixed 2-decimal strings", () => {
    expect(formatPayPalAmount(2000, "USD")).toBe("20.00");
    expect(formatPayPalAmount(2550, "EUR")).toBe("25.50");
    expect(formatPayPalAmount(6500, "SGD")).toBe("65.00");
    expect(formatPayPalAmount(50000, "IDR")).toBe("50000");
  });
});

describe("mapPayPalEventStatus", () => {
  it("maps PayPal webhook event types cleanly", () => {
    expect(mapPayPalEventStatus("PAYMENT.CAPTURE.COMPLETED")).toBe("paid");
    expect(mapPayPalEventStatus("CHECKOUT.ORDER.COMPLETED")).toBe("paid");
    expect(mapPayPalEventStatus("PAYMENT.CAPTURE.DENIED")).toBe("failed");
    expect(mapPayPalEventStatus("PAYMENT.CAPTURE.REFUNDED")).toBe("refunded");
    expect(mapPayPalEventStatus("CUSTOMER.DISPUTE.CREATED")).toBe("ignore");
  });
});
