export const MIDTRANS_VA_BANKS = ["bca", "bni", "bri", "mandiri", "permata", "cimb"] as const;
export type MidtransVaBank = (typeof MIDTRANS_VA_BANKS)[number];

export const MIDTRANS_VA_BANK_LABELS: Record<MidtransVaBank, string> = {
  bca: "BCA",
  bni: "BNI",
  bri: "BRI",
  mandiri: "Mandiri",
  permata: "Permata",
  cimb: "CIMB",
};

export const MIDTRANS_EWALLET_CHANNELS = ["gopay", "shopeepay"] as const;
export type MidtransEwalletChannel = (typeof MIDTRANS_EWALLET_CHANNELS)[number];

export const MIDTRANS_EWALLET_LABELS: Record<MidtransEwalletChannel, string> = {
  gopay: "GoPay",
  shopeepay: "ShopeePay",
};

export type MidtransCoreMethod = "qris" | "va" | "ewallet";

export interface MidtransCorePayment {
  orderNo: string;
  method: MidtransCoreMethod;
  channelLabel: string;
  totalMinor: number;
  creditAmountMinor: number;
  expiresAt: string | null;
  qrDataUrl: string | null;
  qrImageUrl: string | null;
  deeplinkUrl: string | null;
  vaNumber: string | null;
  billerCode: string | null;
  billKey: string | null;
}

export interface MidtransCorePayloadInput {
  orderNo: string;
  totalMinor: number;
  taxMinor: number;
  gatewayFeeMinor: number;
  taxLabel: string | null;
  description: string;
  customerName: string;
  customerEmail: string;
  returnUrl: string;
  method: MidtransCoreMethod;
  vaBank?: MidtransVaBank;
  ewalletChannel?: MidtransEwalletChannel;
}

export function buildMidtransCorePayload(
  input: MidtransCorePayloadInput,
): Record<string, unknown> {
  const netItemPrice = Math.max(0, input.totalMinor - input.taxMinor - input.gatewayFeeMinor);
  const itemDetails: Array<{ id: string; price: number; quantity: number; name: string }> = [
    {
      id: "certify-credit",
      price: netItemPrice,
      quantity: 1,
      name: input.description.slice(0, 50),
    },
  ];
  if (input.taxMinor > 0) {
    itemDetails.push({
      id: "tax",
      price: input.taxMinor,
      quantity: 1,
      name: (input.taxLabel ?? "PPN").slice(0, 50),
    });
  }
  if (input.gatewayFeeMinor > 0) {
    itemDetails.push({
      id: "payment-fee",
      price: input.gatewayFeeMinor,
      quantity: 1,
      name: "Payment processing fee",
    });
  }

  const base: Record<string, unknown> = {
    transaction_details: {
      order_id: input.orderNo,
      gross_amount: input.totalMinor,
    },
    item_details: itemDetails,
    customer_details: {
      first_name: input.customerName.slice(0, 64),
      email: input.customerEmail,
    },
  };

  if (input.method === "qris") {
    return {
      ...base,
      payment_type: "qris",
      qris: { acquirer: "gopay" },
    };
  }

  if (input.method === "va") {
    const bank = input.vaBank ?? "bca";
    if (bank === "mandiri") {
      return {
        ...base,
        payment_type: "echannel",
        echannel: {
          bill_info1: "Payment:",
          bill_info2: "Certify Credits",
        },
      };
    }
    return {
      ...base,
      payment_type: "bank_transfer",
      bank_transfer: { bank },
    };
  }

  const channel = input.ewalletChannel ?? "gopay";
  if (channel === "shopeepay") {
    return {
      ...base,
      payment_type: "shopeepay",
      shopeepay: { callback_url: input.returnUrl },
    };
  }

  return {
    ...base,
    payment_type: "gopay",
    gopay: {
      enable_callback: true,
      callback_url: input.returnUrl,
    },
  };
}

function channelLabelFor(
  method: MidtransCoreMethod,
  vaBank?: MidtransVaBank,
  ewalletChannel?: MidtransEwalletChannel,
): string {
  if (method === "qris") return "QRIS";
  if (method === "va") {
    const bank = vaBank ?? "bca";
    return bank === "mandiri"
      ? "Mandiri Bill"
      : `${MIDTRANS_VA_BANK_LABELS[bank]} Virtual Account`;
  }
  return MIDTRANS_EWALLET_LABELS[ewalletChannel ?? "gopay"];
}

export function parseMidtransCoreResponse(
  raw: Record<string, unknown>,
  meta: {
    orderNo: string;
    method: MidtransCoreMethod;
    vaBank?: MidtransVaBank;
    ewalletChannel?: MidtransEwalletChannel;
    totalMinor: number;
    creditAmountMinor: number;
    qrDataUrl?: string | null;
  },
): MidtransCorePayment {
  const vaNumbers = Array.isArray(raw.va_numbers)
    ? (raw.va_numbers as Array<Record<string, unknown>>)
    : [];
  const firstVa =
    vaNumbers[0] && typeof vaNumbers[0].va_number === "string" ? vaNumbers[0].va_number : null;
  const permataVa =
    typeof raw.permata_va_number === "string" ? raw.permata_va_number : null;

  const billerCode = typeof raw.biller_code === "string" ? raw.biller_code : null;
  const billKey = typeof raw.bill_key === "string" ? raw.bill_key : null;

  const actions = Array.isArray(raw.actions)
    ? (raw.actions as Array<Record<string, unknown>>)
    : [];
  let qrImageUrl: string | null = null;
  let deeplinkUrl: string | null = null;
  for (const action of actions) {
    const name = typeof action.name === "string" ? action.name : "";
    const url = typeof action.url === "string" ? action.url : null;
    if (!url) continue;
    if (name === "generate-qr-code-v2" || (name === "generate-qr-code" && !qrImageUrl)) {
      qrImageUrl = url;
    } else if (name === "deeplink-redirect" && !deeplinkUrl) {
      deeplinkUrl = url;
    }
  }

  return {
    orderNo: meta.orderNo,
    method: meta.method,
    channelLabel: channelLabelFor(meta.method, meta.vaBank, meta.ewalletChannel),
    totalMinor: meta.totalMinor,
    creditAmountMinor: meta.creditAmountMinor,
    expiresAt: typeof raw.expiry_time === "string" ? raw.expiry_time : null,
    qrDataUrl: meta.qrDataUrl ?? null,
    qrImageUrl,
    deeplinkUrl,
    vaNumber: firstVa ?? permataVa,
    billerCode,
    billKey,
  };
}
