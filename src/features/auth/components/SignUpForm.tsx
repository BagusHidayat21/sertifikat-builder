"use client";

import { ArrowLeft } from "lucide-react";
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
      <div className="space-y-5">
        <FormAlert tone="info">
          <p className="font-semibold">{t("authPage.checkEmail.title")}</p>
          <p className="mt-1 text-ink-soft">
            {t("authPage.checkEmail.body", { email: form.email.trim() })}
          </p>
        </FormAlert>
        <Link
          href={authHref("/login", next)}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-line bg-paper px-4 text-sm font-medium text-ink shadow-[0_1px_2px_rgb(11_18_32/0.04)] transition-colors hover:border-brand/40 hover:bg-surface"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>{t("authPage.backToSignIn")}</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <form onSubmit={form.submit} noValidate className="space-y-4">
        {form.errors.form && (
          <FormAlert tone="error">
            {t(form.errors.form)}{" "}
            {form.errors.form === "authPage.error.emailTaken" && (
              <Link href={authHref("/login", next)} className="font-semibold underline">
                {t("site.account.signIn")}
              </Link>
            )}
          </FormAlert>
        )}
        <Field
          label={t("authPage.field.name")}
          name="name"
          autoComplete="name"
          placeholder={t("authPage.field.namePlaceholder")}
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
          placeholder={t("authPage.field.emailPlaceholder")}
          value={form.email}
          onChange={(event) => form.setEmail(event.target.value)}
          error={form.errors.email && t(form.errors.email)}
        />
        <Field
          label={t("authPage.field.password")}
          type="password"
          name="password"
          autoComplete="new-password"
          placeholder={t("authPage.field.passwordPlaceholder")}
          hint={t("authPage.field.passwordHint")}
          value={form.password}
          onChange={(event) => form.setPassword(event.target.value)}
          error={form.errors.password && t(form.errors.password)}
        />
        <div className="pt-1">
          <SubmitButton
            busy={form.submitting || redirecting}
            label={redirecting ? t("authPage.redirecting") : t("authPage.signUp.submit")}
          />
        </div>
      </form>

      <OrDivider />

      <GoogleButton />
    </div>
  );
}
