"use client";

import { Loader2, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { AppDialog, dialogBody, dialogFooter } from "@/components/app/AppDialog";
import { TextareaField } from "@/components/app/fields";
import { Field } from "@/components/site/Field";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { FormAlert } from "@/features/auth";
import { authFetch } from "@/lib/api/auth-fetch";
import type { CertificateView } from "./types";

interface SendCertificateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  certificate: CertificateView;
}

/** Emails one certificate (picture attached) through /api/send-certificate. */
export function SendCertificateDialog({
  open,
  onOpenChange,
  certificate,
}: SendCertificateDialogProps) {
  const { t } = useLanguage();
  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("app.certs.send.title")}
      description={t("app.certs.send.lead", { name: certificate.name })}
    >
      <SendForm certificate={certificate} onDone={() => onOpenChange(false)} />
    </AppDialog>
  );
}

function SendForm({ certificate, onDone }: { certificate: CertificateView; onDone: () => void }) {
  const { t } = useLanguage();
  const router = useRouter();
  const [email, setEmail] = useState(certificate.email ?? "");
  const [subject, setSubject] = useState(
    t("app.certs.send.defaultSubject", { number: certificate.certificateNo }),
  );
  const [message, setMessage] = useState(
    t("app.certs.send.defaultMessage", { name: certificate.name, url: certificate.checkUrl }),
  );
  const [error, setError] = useState<"email" | "failed" | null>(null);
  const [sending, setSending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError("email");
    if (!certificate.imageUrl) return setError("failed");
    setError(null);
    setSending(true);
    try {
      const response = await authFetch("/api/send-certificate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          certificateId: certificate.id,
          recipientEmail: email.trim(),
          recipientName: certificate.name,
          imageUrl: certificate.imageUrl,
          scoreImageUrl: certificate.scoreImageUrl,
          certificateNo: certificate.certificateNo,
          subject: subject.trim() || undefined,
          message: message.trim() || undefined,
          issueDate: certificate.issueDate,
          expiryDate: certificate.expiredDate ?? undefined,
          certificateType: certificate.category ?? undefined,
        }),
      });
      if (!response.ok) throw new Error(String(response.status));
      toast.success(t("app.certs.send.done", { email: email.trim() }));
      router.refresh();
      onDone();
    } catch {
      setError("failed");
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className={`${dialogBody} space-y-5`}>
        {error === "failed" && <FormAlert tone="error">{t("app.certs.send.failed")}</FormAlert>}
        <Field
          label={t("app.certs.send.to")}
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={error === "email" ? t("app.recipients.error.email") : undefined}
          maxLength={254}
          required
        />
        <Field
          label={t("app.certs.send.subject")}
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          maxLength={200}
        />
        <TextareaField
          label={t("app.certs.send.message")}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          rows={6}
          maxLength={5000}
        />
      </div>
      <div className={dialogFooter}>
        <button
          type="button"
          onClick={onDone}
          className={buttonStyles({ variant: "secondary", size: "sm" })}
        >
          {t("common.cancel")}
        </button>
        <button
          type="submit"
          disabled={sending}
          aria-busy={sending}
          className={buttonStyles({ size: "sm" })}
        >
          {sending ? (
            <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <Send aria-hidden="true" />
          )}
          {t("app.certs.send.submit")}
        </button>
      </div>
    </form>
  );
}
