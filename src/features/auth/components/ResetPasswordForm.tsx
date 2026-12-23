"use client";

import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Field } from "@/components/site/Field";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { useResetPasswordForm } from "../hooks/useResetPasswordForm";
import { FormAlert } from "./FormAlert";
import { SubmitButton } from "./SubmitButton";

export function ResetPasswordForm() {
  const { t } = useLanguage();
  const form = useResetPasswordForm();

  if (form.checking) {
    return (
      <p className="flex items-center gap-2 text-ink-soft" role="status">
        <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
        {t("authPage.checking")}
      </p>
    );
  }

  if (form.linkExpired) {
    return (
      <div className="space-y-6">
        <FormAlert tone="error">
          <p className="font-semibold">{t("authPage.reset.expiredTitle")}</p>
          <p className="mt-1">{t("authPage.reset.expiredBody")}</p>
        </FormAlert>
        <Link href="/forgot-password" className={buttonStyles({ className: "w-full" })}>
          {t("authPage.reset.requestNew")}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={form.submit} noValidate className="space-y-5">
      {form.error && form.error !== "authPage.error.passwordShort" && (
        <FormAlert tone="error">{t(form.error)}</FormAlert>
      )}
      <Field
        label={t("authPage.field.newPassword")}
        type="password"
        name="password"
        autoComplete="new-password"
        hint={t("authPage.field.passwordHint")}
        value={form.password}
        onChange={(event) => form.setPassword(event.target.value)}
        error={form.error === "authPage.error.passwordShort" ? t(form.error) : undefined}
      />
      <SubmitButton busy={form.submitting} label={t("authPage.reset.submit")} />
    </form>
  );
}
