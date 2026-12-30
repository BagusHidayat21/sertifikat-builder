"use client";

import { Check, Copy, ExternalLink, Loader2, RefreshCw, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { authFetch } from "@/lib/api/auth-fetch";
import type { MidtransCorePayment } from "@/lib/billing/gateways/midtrans-core";
import { formatMoney, type CurrencyCode } from "@/lib/i18n/format";
import { formatCredits } from "../pricing";

interface MidtransPaymentStepProps {
  payment: MidtransCorePayment;
  currency: CurrencyCode;
  onPaid: () => void;
  onCancelled: () => void;
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const { language } = useLanguage();
  const { isCopied, copy } = useCopyToClipboard(1800);
  const copied = isCopied();

  async function handleCopy() {
    const ok = await copy(value);
    if (ok) {
      toast.success(language === "id" ? "Disalin" : "Copied");
    } else {
      toast.error(language === "id" ? "Gagal menyalin" : "Copy failed");
    }
  }

  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface/60 px-3 py-2.5">
      <div className="min-w-0">
        <p className="text-[0.6875rem] text-ink-soft">{label}</p>
        <p className="truncate font-mono text-sm font-bold tracking-wide text-ink">{value}</p>
      </div>
      <button
        type="button"
        onClick={() => void handleCopy()}
        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-line bg-paper px-2.5 text-xs font-medium text-ink transition-colors hover:border-ink/30"
      >
        {copied ? (
          <Check className="size-3.5 text-verified" aria-hidden="true" />
        ) : (
          <Copy className="size-3.5" aria-hidden="true" />
        )}
        {copied ? (language === "id" ? "Tersalin" : "Copied") : language === "id" ? "Salin" : "Copy"}
      </button>
    </div>
  );
}

/**
 * Custom in-modal Midtrans Core API payment view (QRIS, Bank VA, GoPay, ShopeePay).
 * Keeps users inside Certivo with live auto-polling and real transaction cancellation.
 */
export function MidtransPaymentStep({
  payment,
  currency,
  onPaid,
  onCancelled,
}: MidtransPaymentStepProps) {
  const { t, language } = useLanguage();
  const [checking, setChecking] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const checkStatus = useCallback(async () => {
    const res = await authFetch("/api/billing/midtrans/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderNo: payment.orderNo }),
    });
    const body = (await res.json().catch(() => null)) as { status?: string } | null;
    if (!res.ok) return null;
    return body?.status ?? "pending";
  }, [payment.orderNo]);

  useEffect(() => {
    let active = true;
    const timer = window.setInterval(() => {
      void checkStatus()
        .then((status) => {
          if (!active || !status) return;
          if (status === "paid") {
            window.clearInterval(timer);
            toast.success(t("app.billing.topupSuccess"));
            onPaid();
          } else if (status === "cancelled" || status === "expired" || status === "failed") {
            window.clearInterval(timer);
            toast.info(t("app.billing.topupCancelled"));
            onCancelled();
          }
        })
        .catch(() => {
          // Ignore transient polling failures
        });
    }, 4000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [checkStatus, onCancelled, onPaid, t]);

  async function handleManualCheck() {
    if (checking || cancelling) return;
    setChecking(true);
    try {
      const status = await checkStatus();
      if (status === "paid") {
        toast.success(t("app.billing.topupSuccess"));
        onPaid();
      } else if (status === "cancelled" || status === "expired" || status === "failed") {
        toast.info(t("app.billing.topupCancelled"));
        onCancelled();
      } else {
        toast.info(t("app.billing.topupProcessing"));
      }
    } catch {
      toast.error(t("app.billing.topupFailed"));
    } finally {
      setChecking(false);
    }
  }

  async function handleCancel() {
    if (cancelling) return;
    setCancelling(true);
    try {
      const res = await authFetch("/api/billing/midtrans/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNo: payment.orderNo }),
      });
      if (!res.ok) {
        if (res.status === 409) {
          toast.success(t("app.billing.topupSuccess"));
          onPaid();
          return;
        }
        toast.error(t("app.billing.topupFailed"));
        return;
      }
      toast.info(t("app.billing.topupCancelled"));
      onCancelled();
    } catch {
      toast.error(t("app.billing.topupFailed"));
    } finally {
      setCancelling(false);
    }
  }

  const qrSrc = payment.qrImageUrl || payment.qrDataUrl;

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface/50 px-3.5 py-2.5 text-xs">
        <div className="min-w-0">
          <span className="inline-flex rounded-md bg-brand/10 px-2 py-0.5 text-[0.6875rem] font-semibold text-brand-strong">
            {payment.channelLabel}
          </span>
          <p className="mt-1 truncate font-mono text-[0.6875rem] text-ink-soft">
            {payment.orderNo}
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm font-bold tabular-nums text-ink">
            {formatMoney(payment.totalMinor, currency, language)}
          </p>
          <p className="text-[0.6875rem] font-semibold tabular-nums text-verified">
            +{formatCredits(payment.creditAmountMinor, currency, language)}
          </p>
        </div>
      </div>

      {qrSrc && (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-line bg-paper p-3.5">
          <div className="rounded-lg bg-white p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrSrc}
              alt={`${payment.channelLabel} QR`}
              className="size-48 object-contain"
            />
          </div>
          <p className="text-center text-xs text-ink-soft">
            {language === "id"
              ? "Scan QR dengan aplikasi bank atau e-Wallet."
              : "Scan QR with your banking or e-Wallet app."}
          </p>
        </div>
      )}

      {payment.vaNumber && (
        <CopyRow
          label={language === "id" ? "Nomor Virtual Account" : "Virtual Account Number"}
          value={payment.vaNumber}
        />
      )}

      {payment.billerCode && payment.billKey && (
        <div className="space-y-2">
          <CopyRow
            label={language === "id" ? "Kode Perusahaan (Biller Code)" : "Biller Code"}
            value={payment.billerCode}
          />
          <CopyRow
            label={language === "id" ? "Kode Bayar (Bill Key)" : "Bill Key"}
            value={payment.billKey}
          />
        </div>
      )}

      {payment.deeplinkUrl && (
        <div className="flex justify-end">
          <a
            href={payment.deeplinkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonStyles({ size: "sm", variant: "secondary", className: "h-9 gap-1.5" })}
          >
            <ExternalLink className="size-3.5" aria-hidden="true" />
            {language === "id" ? `Buka ${payment.channelLabel}` : `Open ${payment.channelLabel}`}
          </a>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 text-[0.6875rem] text-ink-soft">
        <span className="inline-flex items-center gap-1.5">
          <Loader2 className="size-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          {language === "id" ? "Menunggu pembayaran otomatis..." : "Waiting for payment..."}
        </span>
        {payment.expiresAt && <span className="tabular-nums">{payment.expiresAt}</span>}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => void handleCancel()}
          disabled={cancelling || checking}
          className={buttonStyles({ size: "sm", variant: "secondary", className: "h-9 gap-1.5" })}
        >
          {cancelling ? (
            <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <X className="size-3.5" aria-hidden="true" />
          )}
          {language === "id" ? "Batalkan" : "Cancel"}
        </button>
        <button
          type="button"
          onClick={() => void handleManualCheck()}
          disabled={checking || cancelling}
          className={buttonStyles({ size: "sm", className: "h-9 gap-1.5" })}
        >
          {checking ? (
            <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <RefreshCw className="size-3.5" aria-hidden="true" />
          )}
          {language === "id" ? "Cek status" : "Check status"}
        </button>
      </div>
    </div>
  );
}
