import type { CurrencyCode } from "@/lib/i18n/format";
import type { TopupGatewayProvider } from "../topup";

export interface CheckoutInput {
  orderNo: string;
  currency: CurrencyCode;
  subtotalMinor: number;
  creditAmountMinor?: number;
  taxMinor: number;
  gatewayFeeMinor: number;
  totalMinor: number;
  taxLabel: string | null;
  customerEmail: string;
  customerName: string;
  description: string;
  returnUrl: string;
  cancelUrl: string;
  enabledPayments?: readonly string[];
}

export interface CheckoutResult {
  provider: TopupGatewayProvider;
  sessionId: string;
  redirectUrl: string;
}
