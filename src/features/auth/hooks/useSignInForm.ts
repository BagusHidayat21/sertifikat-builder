"use client";

import { type FormEvent, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import type { TranslationKey } from "@/contexts/language/config";
import { PASSWORD_MIN_SIGN_IN, isValidEmail, signInErrorKey } from "../errors";

type FieldErrors = Partial<Record<"email" | "password" | "form", TranslationKey>>;

/**
 * State and submit of the sign-in form. After a successful sign-in the page's
 * useRedirectWhenSignedIn takes the visitor on, so this hook does not navigate.
 */
export function useSignInForm() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: FieldErrors = {};
    if (!isValidEmail(email)) found.email = "authPage.error.email";
    if (password.length < PASSWORD_MIN_SIGN_IN) found.password = "authPage.error.passwordRequired";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      await signIn(email, password);
    } catch (error) {
      setErrors({ form: signInErrorKey(error instanceof Error ? error.message : "") });
      setSubmitting(false);
    }
    // On success the button stays busy until the redirect happens.
  }

  return { email, setEmail, password, setPassword, errors, submitting, submit };
}
