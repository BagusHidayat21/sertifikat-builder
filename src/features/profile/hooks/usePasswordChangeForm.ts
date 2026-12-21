"use client";

import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import type { TranslationKey } from "@/contexts/language/config";
import { PASSWORD_MIN_SIGN_UP, requestReauthentication, updatePassword } from "@/features/auth";
import { passwordChangeErrorKey } from "@/features/auth/errors";
import { useLanguage } from "@/contexts/language";

/** A new password for the signed-in account, typed twice, with optional OTP reauthentication. */
export function usePasswordChangeForm() {
  const { t } = useLanguage();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [nonce, setNonce] = useState("");
  const [otpVisible, setOtpVisible] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [error, setError] = useState<TranslationKey | null>(null);
  const [saving, setSaving] = useState(false);

  async function sendOtp() {
    setError(null);
    setSendingOtp(true);
    try {
      await requestReauthentication();
      setOtpVisible(true);
      toast.success(t("app.account.password.otpSent"));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (process.env.NODE_ENV === "development") {
        console.error("[account] reauthenticate failed:", msg);
      }
      setError(passwordChangeErrorKey(msg));
    } finally {
      setSendingOtp(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < PASSWORD_MIN_SIGN_UP) return setError("authPage.error.passwordShort");
    if (password !== confirm) return setError("app.account.password.mismatch");
    if (otpVisible && !nonce.trim()) return setError("app.account.password.reauthRequired");

    setError(null);
    setSaving(true);
    try {
      await updatePassword(password, nonce || undefined);
      setPassword("");
      setConfirm("");
      setNonce("");
      setOtpVisible(false);
      toast.success(t("app.account.password.saved"));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (process.env.NODE_ENV === "development") {
        console.error("[account] password update failed:", msg);
      }
      const key = passwordChangeErrorKey(msg);
      if (key === "app.account.password.reauthRequired") {
        setOtpVisible(true);
      }
      setError(key);
    } finally {
      setSaving(false);
    }
  }

  return {
    password,
    confirm,
    nonce,
    otpVisible,
    sendingOtp,
    setPassword: (value: string) => {
      setPassword(value);
      setError(null);
    },
    setConfirm: (value: string) => {
      setConfirm(value);
      setError(null);
    },
    setNonce: (value: string) => {
      setNonce(value);
      setError(null);
    },
    sendOtp,
    error,
    saving,
    submit,
  };
}
