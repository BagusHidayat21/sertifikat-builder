"use client";

import { type FormEvent, useState } from "react";
import { Loader2 } from "lucide-react";
import { Field } from "@/components/site/Field";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { FormAlert, requestEmailChange } from "@/features/auth";
import { emailChangeErrorKey, isValidEmail } from "@/features/auth/errors";

interface EmailChangeFormProps {
  currentEmail: string;
}

/** Sends a confirmation link to a new email address (Supabase change-email template). */
export function EmailChangeForm({ currentEmail }: EmailChangeFormProps) {
  const { t } = useLanguage();
  const [newEmail, setNewEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = newEmail.trim().toLowerCase();
    if (!isValidEmail(cleaned)) {
      setError(t("authPage.error.email"));
      return;
    }
    if (cleaned === currentEmail.trim().toLowerCase()) {
      setError(t("app.account.email.same"));
      return;
    }
    setError(null);
    setSentTo(null);
    setSaving(true);
    try {
      await requestEmailChange(cleaned);
      setSentTo(cleaned);
      setNewEmail("");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (process.env.NODE_ENV === "development") {
        console.error("[account] email change failed:", msg);
      }
      setError(t(emailChangeErrorKey(msg)));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-4">
      {error && <FormAlert tone="error">{error}</FormAlert>}
      {sentTo && (
        <FormAlert tone="info">{t("app.account.email.sent", { email: sentTo })}</FormAlert>
      )}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field
          label={t("app.account.profile.email")}
          name="current-email"
          type="email"
          value={currentEmail}
          readOnly
          aria-readonly="true"
        />
        <Field
          label={t("app.account.email.newLabel")}
          type="email"
          name="new-email"
          autoComplete="email"
          inputMode="email"
          placeholder="nama@domain.com"
          value={newEmail}
          onChange={(event) => {
            setNewEmail(event.target.value);
            setError(null);
          }}
        />
      </div>
      <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-relaxed text-ink-soft">{t("app.account.email.lead")}</p>
        <button
          type="submit"
          disabled={!newEmail.trim() || saving}
          aria-busy={saving}
          className={buttonStyles({
            variant: "secondary",
            size: "sm",
            className: "w-full shrink-0 sm:w-auto",
          })}
        >
          {saving && (
            <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          )}
          {t("app.account.email.submit")}
        </button>
      </div>
    </form>
  );
}
