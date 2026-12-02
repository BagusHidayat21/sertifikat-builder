"use client";

import { type FormEvent, useState } from "react";
import type { TranslationKey } from "@/contexts/language/config";
import { isValidEmail } from "../errors";
import { sendPasswordReset } from "../service";

/**
 * Asks Supabase to email a reset link. The result screen is the same whether or not the address
 * has an account, so the form cannot be used to find out who is registered.
 */
export function useForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<TranslationKey | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidEmail(email)) {
      setError("authPage.error.email");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await sendPasswordReset(email);
      setSent(true);
    } catch (err) {
      const message = err instanceof Error ? err.message.toLowerCase() : "";
      // Only a rate limit is worth telling apart; anything else would leak whether the address exists.
      if (message.includes("rate limit") || message.includes("too many")) {
        setError("authPage.error.tooMany");
      } else {
        setSent(true);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return { email, setEmail, error, submitting, sent, submit };
}
