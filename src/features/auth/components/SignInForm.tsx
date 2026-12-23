"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Field } from "@/components/site/Field";
import { useLanguage } from "@/contexts/language";
import { isValidEmail, magicLinkErrorKey } from "../errors";
import { useRedirectWhenSignedIn } from "../hooks/useRedirectWhenSignedIn";
import { useSignInForm } from "../hooks/useSignInForm";
import { sendMagicLink } from "../service";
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
  const [magicMode, setMagicMode] = useState(false);
  const [magicBusy, setMagicBusy] = useState(false);
  const [magicSent, setMagicSent] = useState(false);
  const [magicError, setMagicError] = useState<string | null>(null);
  const busy = form.submitting || redirecting || magicBusy;

  async function submitMagicLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidEmail(form.email)) {
      setMagicError(t("authPage.error.email"));
      return;
    }
    setMagicError(null);
    setMagicBusy(true);
    try {
      await sendMagicLink(form.email, next);
      setMagicSent(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      const lower = msg.toLowerCase();
      // Keep anti-enumeration: do not reveal whether an address is registered.
      if (lower.includes("signups not allowed") || lower.includes("user not found")) {
        setMagicSent(true);
      } else {
        if (process.env.NODE_ENV === "development") {
          console.error("[auth] magic link failed:", msg);
        }
        setMagicError(t(magicLinkErrorKey(msg)));
      }
    } finally {
      setMagicBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <GoogleButton />
      <OrDivider />
      {magicMode ? (
        <form onSubmit={(event) => void submitMagicLink(event)} noValidate className="space-y-5">
          {magicError && <FormAlert tone="error">{magicError}</FormAlert>}
          {magicSent && (
            <FormAlert tone="info">
              {t("authPage.magicLink.sent", { email: form.email.trim() })}
            </FormAlert>
          )}
          <Field
            label={t("authPage.field.email")}
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            value={form.email}
            onChange={(event) => {
              form.setEmail(event.target.value);
              setMagicError(null);
              setMagicSent(false);
            }}
          />
          <SubmitButton busy={busy} label={t("authPage.magicLink.submit")} />
          <div className="text-center">
            <button
              type="button"
              onClick={() => {
                setMagicMode(false);
                setMagicError(null);
                setMagicSent(false);
              }}
              className="text-sm font-medium text-brand-strong underline-offset-4 hover:underline"
            >
              {t("authPage.magicLink.back")}
            </button>
          </div>
        </form>
      ) : (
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
                href="/forgot-password"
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
          <div className="text-center">
            <button
              type="button"
              onClick={() => {
                setMagicMode(true);
                setMagicError(null);
                setMagicSent(false);
              }}
              className="text-sm font-medium text-ink-soft underline-offset-4 hover:text-brand-strong hover:underline"
            >
              {t("authPage.magicLink.toggle")}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
