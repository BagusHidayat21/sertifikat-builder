"use client";

import Link from "next/link";
import { Field } from "@/components/site/Field";
import { useLanguage } from "@/contexts/language";
import { useRedirectWhenSignedIn } from "../hooks/useRedirectWhenSignedIn";
import { useSignUpForm } from "../hooks/useSignUpForm";
import { authHref } from "../redirects";
import { FormAlert } from "./FormAlert";
import { GoogleButton, OrDivider } from "./GoogleButton";
import { SubmitButton } from "./SubmitButton";

interface SignUpFormProps {
  next: string | null;
}

export function SignUpForm({ next }: SignUpFormProps) {
  const { t } = useLanguage();
  const { redirecting } = useRedirectWhenSignedIn(next);
  const form = useSignUpForm();

  if (form.awaitingEmail) {
    return (
      <div className="space-y-6">
        <FormAlert tone="info">
          <p className="font-semibold">{t("authPage.checkEmail.title")}</p>
          <p className="mt-1">{t("authPage.checkEmail.body", { email: form.email.trim() })}</p>
        </FormAlert>
        <Link
          href={authHref("/masuk", next)}
          className="inline-block font-semibold text-brand-strong underline-offset-4 hover:underline"
        >
          {t("authPage.backToSignIn")}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <GoogleButton />
      <OrDivider />
      <form onSubmit={form.submit} noValidate className="space-y-5">
        {form.errors.form && (
          <FormAlert tone="error">
            {t(form.errors.form)}{" "}
            {form.errors.form === "authPage.error.emailTaken" && (
              <Link href={authHref("/masuk", next)} className="font-semibold underline">
                {t("site.account.signIn")}
              </Link>
            )}
          </FormAlert>
        )}
        <Field
          label={t("authPage.field.name")}
          name="name"
          autoComplete="name"
          value={form.fullName}
          onChange={(event) => form.setFullName(event.target.value)}
          error={form.errors.fullName && t(form.errors.fullName)}
        />
        <Field
          label={t("authPage.field.email")}
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          value={form.email}
          onChange={(event) => form.setEmail(event.target.value)}
          error={form.errors.email && t(form.errors.email)}
        />
        <Field
          label={t("authPage.field.password")}
          type="password"
          name="password"
          autoComplete="new-password"
          hint={t("authPage.field.passwordHint")}
          value={form.password}
          onChange={(event) => form.setPassword(event.target.value)}
          error={form.errors.password && t(form.errors.password)}
        />
        <SubmitButton
          busy={form.submitting || redirecting}
          label={redirecting ? t("authPage.redirecting") : t("authPage.signUp.submit")}
        />
      </form>
    </div>
  );
}
