"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/language";
import type { TranslationKey } from "@/contexts/language/config";
import { PASSWORD_MIN_SIGN_UP } from "../errors";
import { destinationAfterSignIn } from "../redirects";
import { updatePassword } from "../service";

/**
 * New password after a reset link. The link signs the person in (via /auth/callback), so the form
 * only works with a session; without one (`linkExpired`) the page offers to send a new link.
 */
export function useResetPasswordForm() {
  const router = useRouter();
  const { t } = useLanguage();
  const { initialized, isAuthenticated, role } = useAuth();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<TranslationKey | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < PASSWORD_MIN_SIGN_UP) {
      setError("authPage.error.passwordShort");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await updatePassword(password);
      toast.success(t("authPage.reset.done"));
      router.replace(destinationAfterSignIn(role, null));
    } catch (err) {
      const message = err instanceof Error ? err.message.toLowerCase() : "";
      setError(
        message.includes("different") || message.includes("same")
          ? "authPage.error.samePassword"
          : "authPage.error.generic",
      );
      setSubmitting(false);
    }
  }

  return {
    checking: !initialized,
    linkExpired: initialized && !isAuthenticated,
    password,
    setPassword,
    error,
    submitting,
    submit,
  };
}
