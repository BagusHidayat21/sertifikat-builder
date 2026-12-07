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
  email: string;
}

/** Name and username; the email is shown but changed only through support for now. */
export function AccountDetailsForm({ fullName, username, email }: AccountDetailsFormProps) {
  const { t } = useLanguage();
  const form = useAccountDetailsForm({ fullName, username });

  return (
    <form onSubmit={form.submit} noValidate className="space-y-5">
      {form.failed && <FormAlert tone="error">{t("app.account.error.save")}</FormAlert>}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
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
      <Field
        label={t("app.account.profile.email")}
        name="email"
        type="email"
        value={email}
        readOnly
        aria-readonly="true"
        hint={t("app.account.profile.emailHint")}
        className="md:max-w-[calc(50%-0.625rem)]"
      />
      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-4">
        {form.dirty && !form.saving && (
          <span className="text-sm text-ink-soft" role="status">
            {t("app.account.profile.unsaved")}
          </span>
        )}
        <button
          type="submit"
          disabled={!form.dirty || form.saving}
          aria-busy={form.saving}
          className={buttonStyles({ size: "sm" })}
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
