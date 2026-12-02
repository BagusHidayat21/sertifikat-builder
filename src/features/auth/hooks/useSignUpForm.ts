"use client";

import { type FormEvent, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import type { TranslationKey } from "@/contexts/language/config";
import { PASSWORD_MIN_SIGN_UP, isValidEmail, signInErrorKey, signUpErrorKey } from "../errors";

type FieldErrors = Partial<Record<"fullName" | "email" | "password" | "form", TranslationKey>>;

/**
 * State and submit of the sign-up form. The account is created by POST /api/auth/register.
 * When the server confirms the address at once, the visitor is signed in straight away
 * (useRedirectWhenSignedIn on the page moves on); otherwise `awaitingEmail` asks them to
 * open the confirmation email.
 */
export function useSignUpForm() {
  const { signIn } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [awaitingEmail, setAwaitingEmail] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: FieldErrors = {};
    if (!fullName.trim()) found.fullName = "authPage.error.nameRequired";
    if (!isValidEmail(email)) found.email = "authPage.error.email";
    if (password.length < PASSWORD_MIN_SIGN_UP) found.password = "authPage.error.passwordShort";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, full_name: fullName.trim() }),
      });
      if (!response.ok) {
        setErrors({ form: signUpErrorKey(response.status) });
        setSubmitting(false);
        return;
      }
      const { confirmed } = (await response.json().catch(() => ({}))) as { confirmed?: boolean };
      if (!confirmed) {
        setAwaitingEmail(true);
        setSubmitting(false);
        return;
      }
      await signIn(email, password);
    } catch (error) {
      setErrors({ form: signInErrorKey(error instanceof Error ? error.message : "") });
      setSubmitting(false);
    }
  }

  return {
    fullName,
    setFullName,
    email,
    setEmail,
    password,
    setPassword,
    errors,
    submitting,
    awaitingEmail,
    submit,
  };
}
