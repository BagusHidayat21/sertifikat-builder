"use client";

import { FileDown, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/language";
import { authFetch } from "@/lib/api/auth-fetch";

interface InvoiceDownloadButtonProps {
  invoiceNo: string;
}

/** Downloads a top-up invoice PDF using Bearer auth (`authFetch`). */
export function InvoiceDownloadButton({ invoiceNo }: InvoiceDownloadButtonProps) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);

  async function handleDownload() {
    if (busy) return;
    setBusy(true);
    try {
      const res = await authFetch(`/api/billing/invoices/${encodeURIComponent(invoiceNo)}/pdf`);
      if (!res.ok) {
        toast.error(t("app.billing.invoiceFailed"));
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${invoiceNo}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      toast.error(t("app.billing.invoiceFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleDownload()}
      disabled={busy}
      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-line bg-surface px-2 py-0.5 text-[0.6875rem] font-medium text-brand-strong transition-colors hover:border-brand/40 disabled:opacity-60"
    >
      {busy ? (
        <Loader2 className="size-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />
      ) : (
        <FileDown className="size-3" aria-hidden="true" />
      )}
      {t("app.billing.invoiceDownload")}
    </button>
  );
}
