"use client";

import { Loader2, Mail, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AppDialog, dialogBody, dialogFooter } from "@/components/app/AppDialog";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { FormAlert } from "@/features/auth";
import { authFetch } from "@/lib/api/auth-fetch";
import { mapInChunks } from "@/lib/utils/chunk";
import { fetchCertificatesForBulkAction } from "../../actions/bulk";
import {
  certificateVerifyUrl,
  partitionBulkEmailTargets,
  type ExportableCertificate,
} from "../../export-rows";

const BULK_EMAIL_CONCURRENCY = 2;

interface BulkSendEmailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationSlug: string;
  certificateIds: string[];
  onCompleted: () => void;
}

/**
 * Sends certificates by email to every selected recipient that has a valid email address,
 * reporting skipped rows honestly and offering one-click retry for failed deliveries.
 */
export function BulkSendEmailDialog({
  open,
  onOpenChange,
  organizationSlug,
  certificateIds,
  onCompleted,
}: BulkSendEmailDialogProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [origin, setOrigin] = useState("");
  const [targets, setTargets] = useState<ExportableCertificate[]>([]);
  const [skippedNoEmail, setSkippedNoEmail] = useState(0);
  const [skippedNoImage, setSkippedNoImage] = useState(0);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(0);
  const [result, setResult] = useState<{ sent: number; failed: ExportableCertificate[] } | null>(
    null,
  );
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void fetchCertificatesForBulkAction(organizationSlug, certificateIds).then((res) => {
      if (cancelled) return;
      setLoading(false);
      if (!res.ok) {
        setLoadError(true);
        return;
      }
      const partitioned = partitionBulkEmailTargets(res.rows);
      setOrigin(res.origin);
      setTargets(partitioned.sendable);
      setSkippedNoEmail(partitioned.skippedNoEmail.length);
      setSkippedNoImage(partitioned.skippedNoImage.length);
    });
    return () => {
      cancelled = true;
    };
  }, [open, organizationSlug, certificateIds]);

  async function runSend(list: ExportableCertificate[]) {
    if (sending || list.length === 0) return;
    setSending(true);
    setDone(0);
    setResult(null);

    let sent = 0;
    const failed: ExportableCertificate[] = [];

    await mapInChunks(list, 1, BULK_EMAIL_CONCURRENCY, async ([cert]) => {
      try {
        const url = certificateVerifyUrl(origin, cert.certificateNo, cert.xid);
        const response = await authFetch("/api/send-certificate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            certificateId: cert.id,
            recipientEmail: cert.email!.trim(),
            recipientName: cert.name,
            imageUrl: cert.imageUrl,
            scoreImageUrl: cert.scoreImageUrl,
            certificateNo: cert.certificateNo,
            subject: t("app.certs.send.defaultSubject", { number: cert.certificateNo }),
            message: t("app.certs.send.defaultMessage", { name: cert.name, url }),
            issueDate: cert.issueDate,
            expiryDate: cert.expiredDate ?? undefined,
            certificateType: cert.category ?? undefined,
          }),
        });
        if (!response.ok) throw new Error(String(response.status));
        sent++;
      } catch {
        failed.push(cert);
      } finally {
        if (mountedRef.current) setDone((prev) => prev + 1);
      }
    });

    if (!mountedRef.current) return;
    setSending(false);
    if (sent > 0) router.refresh();
    if (failed.length === 0) {
      toast.success(t("app.certs.bulkEmail.done", { count: sent }));
      onCompleted();
      onOpenChange(false);
      return;
    }

    setTargets(failed);
    setResult({ sent, failed });
  }

  const total = targets.length;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <AppDialog
      open={open}
      onOpenChange={(next) => !sending && onOpenChange(next)}
      title={t("app.certs.bulkEmail.title")}
      size="sm"
    >
      <div className={`${dialogBody} space-y-4`}>
        {loading ? (
          <p className="flex items-center gap-2 text-sm text-ink-soft" role="status">
            <Loader2
              className="size-4 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            {t("app.certs.bulkEmail.loading")}
          </p>
        ) : loadError ? (
          <FormAlert tone="error">{t("app.certs.bulkEmail.loadError")}</FormAlert>
        ) : (
          <>
            {result ? (
              <FormAlert tone="error">
                {t("app.certs.bulkEmail.partial", {
                  sent: result.sent,
                  failed: result.failed.length,
                })}
              </FormAlert>
            ) : total > 0 ? (
              <p className="text-sm leading-relaxed text-ink">
                {t("app.certs.bulkEmail.ready", { count: total })}
              </p>
            ) : (
              <FormAlert tone="error">{t("app.certs.bulkEmail.noneSendable")}</FormAlert>
            )}

            {(skippedNoEmail > 0 || skippedNoImage > 0) && (
              <p className="rounded-xl bg-surface px-3.5 py-2.5 text-xs leading-relaxed text-ink-soft">
                {t("app.certs.bulkEmail.skipped", {
                  count: skippedNoEmail + skippedNoImage,
                })}
              </p>
            )}

            {sending && (
              <div className="space-y-2">
                <p className="text-sm font-medium text-ink" aria-live="polite">
                  {t("app.certs.bulkEmail.progress", { done, total })}
                </p>
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={total}
                  aria-valuenow={done}
                  className="h-2 overflow-hidden rounded-full bg-surface"
                >
                  <div
                    className="h-full rounded-full bg-brand-strong transition-[width] duration-200 motion-reduce:transition-none"
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <div className={dialogFooter}>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          disabled={sending}
          className={buttonStyles({ variant: "secondary", size: "sm" })}
        >
          {t("common.cancel")}
        </button>
        {!loading && !loadError && total > 0 && (
          <button
            type="button"
            onClick={() => void runSend(targets)}
            disabled={sending}
            aria-busy={sending}
            className={buttonStyles({ size: "sm" })}
          >
            {sending ? (
              <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : result ? (
              <RotateCcw aria-hidden="true" />
            ) : (
              <Mail aria-hidden="true" />
            )}
            {result
              ? t("app.certs.bulkEmail.retry", { count: total })
              : t("app.certs.bulkEmail.send", { count: total })}
          </button>
        )}
      </div>
    </AppDialog>
  );
}
