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
    form.error !== null &&
    form.error !== "authPage.error.passwordShort" &&
    form.error !== "app.account.password.mismatch";

  return (
    <form onSubmit={form.submit} noValidate className="space-y-4">
      {general && form.error && <FormAlert tone="error">{t(form.error)}</FormAlert>}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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
      {form.otpVisible && (
        <div className="rounded-xl border border-line bg-surface p-4">
          <Field
            label={t("app.account.password.otpLabel")}
            name="reauth-nonce"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="123456"
            hint={t("app.account.password.otpHint")}
            value={form.nonce}
            onChange={(event) => form.setNonce(event.target.value)}
            className="w-full sm:max-w-xs"
          />
        </div>
      )}
      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
        <button
          type="button"
          onClick={() => void form.sendOtp()}
          disabled={form.sendingOtp || form.saving}
          aria-busy={form.sendingOtp}
          className={buttonStyles({ variant: "ghost", size: "sm", className: "w-full sm:w-auto" })}
        >
          {form.sendingOtp && (
            <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          )}
          {t("app.account.password.sendOtp")}
        </button>
        <button
          type="submit"
          disabled={!form.password || form.saving}
          aria-busy={form.saving}
          className={buttonStyles({
            variant: "secondary",
            size: "sm",
            className: "w-full sm:w-auto",
          })}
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
