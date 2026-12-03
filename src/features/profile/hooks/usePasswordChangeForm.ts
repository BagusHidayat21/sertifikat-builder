"use client";

import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { PASSWORD_MIN_SIGN_UP, updatePassword } from "@/features/auth";
import { useLanguage } from "@/contexts/language";

type PasswordError =
  | "authPage.error.passwordShort"
  | "app.account.password.mismatch"
  | "authPage.error.samePassword"
  | "authPage.error.generic";

/** A new password for the signed-in account, typed twice. */
export function usePasswordChangeForm() {
  const { t } = useLanguage();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<PasswordError | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < PASSWORD_MIN_SIGN_UP) return setError("authPage.error.passwordShort");
    if (password !== confirm) return setError("app.account.password.mismatch");

    setError(null);
    setSaving(true);
    try {
      await updatePassword(password);
      setPassword("");
      setConfirm("");
      toast.success(t("app.account.password.saved"));
    } catch (err) {
      const message = err instanceof Error ? err.message.toLowerCase() : "";
      setError(
        message.includes("different") || message.includes("same")
          ? "authPage.error.samePassword"
          : "authPage.error.generic",
      );
    } finally {
      setSaving(false);
    }
  }

  return {
    password,
    confirm,
    setPassword: (value: string) => {
      setPassword(value);
      setError(null);
    },
    setConfirm: (value: string) => {
      setConfirm(value);
      setError(null);
    },
    error,
    saving,
    submit,
  };
}
