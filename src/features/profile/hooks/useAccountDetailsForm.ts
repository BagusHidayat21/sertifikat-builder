"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/language";
import { authFetch } from "@/lib/api/auth-fetch";
import {
  type AccountDetails,
  type AccountDetailsErrors,
  changedAccountDetails,
  validateAccountDetails,
} from "../service";

/**
 * Name and username on the account page. Saves through PATCH /api/profile (the server writes
 * `profiles`), then refreshes the page so the sidebar and greeting show the new name.
 */
export function useAccountDetailsForm(saved: AccountDetails) {
  const router = useRouter();
  const { t } = useLanguage();
  const [draft, setDraft] = useState<AccountDetails>(saved);
  const [errors, setErrors] = useState<AccountDetailsErrors>({});
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  const changes = changedAccountDetails(saved, draft);
  const dirty = Object.keys(changes).length > 0;

  function update(field: keyof AccountDetails, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFailed(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validateAccountDetails(draft);
    setErrors(found);
    if (found.fullName || found.username || !dirty) return;

    setSaving(true);
    setFailed(false);
    try {
      const response = await authFetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      });
      if (response.status === 409) {
        setErrors({ username: "app.account.error.usernameTaken" });
        return;
      }
      if (!response.ok) {
        setFailed(true);
        return;
      }
      toast.success(t("app.account.profile.saved"));
      router.refresh();
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return { draft, update, errors, failed, saving, dirty, submit };
}
