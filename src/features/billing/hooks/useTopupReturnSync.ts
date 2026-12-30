"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { orgHref } from "@/components/app/nav";
import { useLanguage } from "@/contexts/language";
import { authFetch } from "@/lib/api/auth-fetch";

/**
 * Automatically verifies Midtrans or captures PayPal orders when the user returns
 * from hosted checkout to `/org/[org]/billing`, even while the top-up modal is closed.
 */
export function useTopupReturnSync(slug: string): { verifying: boolean } {
  const { t } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [finished, setFinished] = useState(false);
  const handledRef = useRef(false);

  const orderParam = searchParams.get("order") || searchParams.get("order_id");
  const isPayPalReturn =
    searchParams.get("topup") === "paypal_return" &&
    Boolean(orderParam) &&
    Boolean(searchParams.get("token"));
  const isMidtransReturn = searchParams.get("topup") === "success" && Boolean(orderParam);
  const verifying = (isPayPalReturn || isMidtransReturn) && !finished;

  useEffect(() => {
    if (handledRef.current) return;
    const status = searchParams.get("topup");
    const orderNo = searchParams.get("order") || searchParams.get("order_id");
    const paypalToken = searchParams.get("token");
    if (!status) return;
    handledRef.current = true;

    const cleanUrl = () => router.replace(orgHref(slug, "billing"));

    if (status === "cancelled") {
      toast.info(t("app.billing.topupCancelled"));
      cleanUrl();
      return;
    }
    if (status === "success" && orderNo) {
      void authFetch("/api/billing/midtrans/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNo }),
      })
        .then(async (res) => {
          const body = (await res.json().catch(() => null)) as { status?: string } | null;
          if (res.ok && body?.status === "paid") {
            toast.success(t("app.billing.topupSuccess"));
          } else if (res.ok && body?.status === "cancelled") {
            toast.info(t("app.billing.topupCancelled"));
          } else if (res.ok && body?.status === "pending") {
            toast.info(t("app.billing.topupProcessing"));
          } else {
            toast.error(t("app.billing.topupFailed"));
          }
          router.refresh();
        })
        .catch(() => {
          toast.error(t("app.billing.topupFailed"));
        })
        .finally(() => {
          setFinished(true);
          cleanUrl();
        });
      return;
    }
    if (status === "success") {
      toast.info(t("app.billing.topupProcessing"));
      router.refresh();
      cleanUrl();
      return;
    }
    if (status === "paypal_return" && orderNo && paypalToken) {
      void authFetch("/api/billing/paypal/capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNo, paypalOrderId: paypalToken }),
      })
        .then(async (res) => {
          const body = (await res.json().catch(() => null)) as { ok?: boolean } | null;
          if (res.ok && body?.ok) {
            toast.success(t("app.billing.topupSuccess"));
            router.refresh();
          } else {
            toast.error(t("app.billing.topupFailed"));
          }
        })
        .catch(() => {
          toast.error(t("app.billing.topupFailed"));
        })
        .finally(() => {
          setFinished(true);
          cleanUrl();
        });
    }
  }, [router, searchParams, slug, t]);

  return { verifying };
}
