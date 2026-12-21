"use client";

import { Loader2 } from "lucide-react";
import { Field } from "@/components/site/Field";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { FormAlert } from "@/features/auth";
import { useAccountDetailsForm } from "../../hooks/useAccountDetailsForm";

interface AccountDetailsFormProps {
  fullName: string;
  username: string;
}

/** Name and username; email is managed in the Security panel below. */
export function AccountDetailsForm({ fullName, username }: AccountDetailsFormProps) {
  const { t } = useLanguage();
  const form = useAccountDetailsForm({ fullName, username });

  return (
    <form onSubmit={form.submit} noValidate className="space-y-4">
      {form.failed && <FormAlert tone="error">{t("app.account.error.save")}</FormAlert>}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field
          label={t("app.account.profile.name")}
          name="full_name"
          autoComplete="name"
          value={form.draft.fullName}
          onChange={(event) => form.update("fullName", event.target.value)}
          error={form.errors.fullName && t(form.errors.fullName)}
          maxLength={100}
        />
        <Field
          label={t("app.account.profile.username")}
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          placeholder={t("app.account.profile.usernamePlaceholder")}
          hint={t("app.account.profile.usernameHint")}
          value={form.draft.username}
          onChange={(event) => form.update("username", event.target.value)}
          error={form.errors.username && t(form.errors.username)}
          maxLength={50}
        />
      </div>
      <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-end">
        {form.dirty && !form.saving && (
          <span className="text-center text-sm text-ink-soft sm:text-left" role="status">
            {t("app.account.profile.unsaved")}
          </span>
        )}
        <button
          type="submit"
          disabled={!form.dirty || form.saving}
          aria-busy={form.saving}
          className={buttonStyles({ size: "sm", className: "w-full sm:w-auto" })}
        >
          {form.saving && (
            <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          )}
          {t("app.account.profile.save")}
        </button>
      </div>
    </form>
  );
}
