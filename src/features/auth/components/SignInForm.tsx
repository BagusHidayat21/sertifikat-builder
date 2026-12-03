"use client";

import Link from "next/link";
import { Field } from "@/components/site/Field";
import { useLanguage } from "@/contexts/language";
import { useRedirectWhenSignedIn } from "../hooks/useRedirectWhenSignedIn";
import { useSignInForm } from "../hooks/useSignInForm";
import { FormAlert } from "./FormAlert";
import { GoogleButton, OrDivider } from "./GoogleButton";
import { SubmitButton } from "./SubmitButton";

interface SignInFormProps {
  /** Page to return to afterwards (already checked by the page). */
  next: string | null;
}

export function SignInForm({ next }: SignInFormProps) {
  const { t } = useLanguage();
  const { redirecting } = useRedirectWhenSignedIn(next);
  const form = useSignInForm();
  const busy = form.submitting || redirecting;

  return (
    <div className="space-y-6">
      <GoogleButton />
      <OrDivider />
      <form onSubmit={form.submit} noValidate className="space-y-5">
        {form.errors.form && <FormAlert tone="error">{t(form.errors.form)}</FormAlert>}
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
          autoComplete="current-password"
          value={form.password}
          onChange={(event) => form.setPassword(event.target.value)}
          error={form.errors.password && t(form.errors.password)}
          labelAside={
            <Link
              href="/lupa-sandi"
              className="text-sm font-medium text-brand-strong underline-offset-4 hover:underline"
            >
              {t("authPage.signIn.forgot")}
            </Link>
          }
        />
        <SubmitButton
          busy={busy}
          label={redirecting ? t("authPage.redirecting") : t("authPage.signIn.submit")}
        />
      </form>
    </div>
  );
}
