"use client";

import { useLanguage } from "@/contexts/language";
import {
  MIDTRANS_EWALLET_CHANNELS,
  MIDTRANS_EWALLET_LABELS,
  MIDTRANS_VA_BANKS,
  MIDTRANS_VA_BANK_LABELS,
  type MidtransEwalletChannel,
  type MidtransVaBank,
} from "@/lib/billing/gateways/midtrans-core";
import {
  MIDTRANS_PAYMENT_METHOD_IDS,
  MIDTRANS_PAYMENT_METHODS,
  type MidtransPaymentMethod,
} from "@/lib/billing/topup";
import { cn } from "@/lib/utils";

interface TopUpMethodSelectorProps {
  paymentMethod: MidtransPaymentMethod;
  onPaymentMethodChange: (method: MidtransPaymentMethod) => void;
  vaBank: MidtransVaBank;
  onVaBankChange: (bank: MidtransVaBank) => void;
  ewalletChannel: MidtransEwalletChannel;
  onEwalletChannelChange: (channel: MidtransEwalletChannel) => void;
}

/** Compact IDR payment method and sub-channel selector (VA bank / e-Wallet). */
export function TopUpMethodSelector({
  paymentMethod,
  onPaymentMethodChange,
  vaBank,
  onVaBankChange,
  ewalletChannel,
  onEwalletChannelChange,
}: TopUpMethodSelectorProps) {
  const { language } = useLanguage();

  return (
    <div className="space-y-2">
      <div className="space-y-1.5">
        <p className="text-[0.6875rem] font-medium text-ink-soft">
          {language === "id" ? "Metode pembayaran" : "Payment method"}
        </p>
        <div className="grid grid-cols-4 gap-1.5">
          {MIDTRANS_PAYMENT_METHOD_IDS.map((methodId) => {
            const method = MIDTRANS_PAYMENT_METHODS[methodId];
            const active = paymentMethod === methodId;
            return (
              <button
                key={methodId}
                type="button"
                onClick={() => onPaymentMethodChange(methodId)}
                className={cn(
                  "rounded-lg border px-2 py-1.5 text-center text-[0.6875rem] font-semibold transition-colors",
                  active
                    ? "border-brand bg-brand/10 text-brand-strong"
                    : "border-line bg-paper text-ink hover:border-ink/30",
                )}
              >
                {language === "id" ? method.labelId : method.labelEn}
              </button>
            );
          })}
        </div>
      </div>

      {paymentMethod === "va" && (
        <div className="grid grid-cols-3 gap-1.5">
          {MIDTRANS_VA_BANKS.map((bank) => {
            const active = vaBank === bank;
            return (
              <button
                key={bank}
                type="button"
                onClick={() => onVaBankChange(bank)}
                className={cn(
                  "rounded-lg border px-2 py-1.5 text-center text-[0.6875rem] font-semibold transition-colors",
                  active
                    ? "border-brand bg-brand/10 text-brand-strong"
                    : "border-line bg-paper text-ink hover:border-ink/30",
                )}
              >
                {MIDTRANS_VA_BANK_LABELS[bank]}
              </button>
            );
          })}
        </div>
      )}

      {paymentMethod === "ewallet" && (
        <div className="grid grid-cols-2 gap-1.5">
          {MIDTRANS_EWALLET_CHANNELS.map((channel) => {
            const active = ewalletChannel === channel;
            return (
              <button
                key={channel}
                type="button"
                onClick={() => onEwalletChannelChange(channel)}
                className={cn(
                  "rounded-lg border px-2 py-1.5 text-center text-[0.6875rem] font-semibold transition-colors",
                  active
                    ? "border-brand bg-brand/10 text-brand-strong"
                    : "border-line bg-paper text-ink hover:border-ink/30",
                )}
              >
                {MIDTRANS_EWALLET_LABELS[channel]}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
