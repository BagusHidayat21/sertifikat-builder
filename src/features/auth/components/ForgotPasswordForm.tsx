"use client";

import Link from "next/link";
import { Field } from "@/components/site/Field";
import { useLanguage } from "@/contexts/language";
import { useForgotPasswordForm } from "../hooks/useForgotPasswordForm";
import { FormAlert } from "./FormAlert";
import { SubmitButton } from "./SubmitButton";

export function ForgotPasswordForm() {
  const { t } = useLanguage();
  const form = useForgotPasswordForm();

  if (form.sent) {
    return (
      <div className="space-y-6">
        <FormAlert tone="info">
          <p className="font-semibold">{t("authPage.forgot.sentTitle")}</p>
          <p className="mt-1">{t("authPage.forgot.sentBody", { email: form.email.trim() })}</p>
        </FormAlert>
        <Link
          href="/masuk"
          className="inline-block font-semibold text-brand-strong underline-offset-4 hover:underline"
        >
          {t("authPage.backToSignIn")}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={form.submit} noValidate className="space-y-5">
      {form.error === "authPage.error.tooMany" && (
        <FormAlert tone="error">{t(form.error)}</FormAlert>
      )}
      <Field
        label={t("authPage.field.email")}
        type="email"
        name="email"
        autoComplete="email"
        inputMode="email"
        value={form.email}
        onChange={(event) => form.setEmail(event.target.value)}
        error={form.error === "authPage.error.email" ? t(form.error) : undefined}
      />
      <SubmitButton busy={form.submitting} label={t("authPage.forgot.submit")} />
    </form>
  );
}
