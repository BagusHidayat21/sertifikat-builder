"use client";

import { Loader2 } from "lucide-react";
import { Field } from "@/components/site/Field";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { FormAlert } from "@/features/auth";
import { usePasswordChangeForm } from "../../hooks/usePasswordChangeForm";

/** A new password, typed twice. Errors of one field sit under it; others above the form. */
export function PasswordChangeForm() {
  const { t } = useLanguage();
  const form = usePasswordChangeForm();
  const general =
    form.error === "authPage.error.samePassword" || form.error === "authPage.error.generic";

  return (
    <form onSubmit={form.submit} noValidate className="space-y-5">
      {general && form.error && <FormAlert tone="error">{t(form.error)}</FormAlert>}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Field
          label={t("authPage.field.newPassword")}
          type="password"
          name="new-password"
          autoComplete="new-password"
          hint={t("authPage.field.passwordHint")}
          value={form.password}
          onChange={(event) => form.setPassword(event.target.value)}
          error={
            form.error === "authPage.error.passwordShort"
              ? t("authPage.error.passwordShort")
              : undefined
          }
        />
        <Field
          label={t("app.account.password.confirm")}
          type="password"
          name="confirm-password"
          autoComplete="new-password"
          value={form.confirm}
          onChange={(event) => form.setConfirm(event.target.value)}
          error={
            form.error === "app.account.password.mismatch"
              ? t("app.account.password.mismatch")
              : undefined
          }
        />
      </div>
      <div className="flex justify-end border-t border-line pt-4">
        <button
          type="submit"
          disabled={!form.password || form.saving}
          aria-busy={form.saving}
          className={buttonStyles({ variant: "secondary", size: "sm" })}
        >
          {form.saving && (
            <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          )}
          {t("app.account.password.save")}
        </button>
      </div>
    </form>
  );
}
