"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MailOpen, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { buttonStyles } from "@/components/site/button-styles";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/language";
import { authFetch } from "@/lib/api/auth-fetch";

/**
 * For an account without organizations and without issuer access: join through an invitation,
 * or turn on issuer access (the free demo subscription, /api/subscription/demo) and create one.
 */
export function IssuerAccessCard() {
  const { t } = useLanguage();
  const { refreshRole } = useAuth();
  const router = useRouter();
  const [pending, setPending] = useState(false);

  const activate = async () => {
    setPending(true);
    try {
      const response = await authFetch("/api/subscription/demo", { method: "POST" });
      if (!response.ok) throw new Error(String(response.status));
      await refreshRole();
      router.refresh();
    } catch {
      toast.error(t("app.access.failed"));
      setPending(false);
    }
  };

  return (
    <section aria-labelledby="access-title" className="space-y-4">
      <h1
        id="access-title"
        className="font-display text-[1.75rem] font-bold leading-tight text-ink"
      >
        {t("app.access.title")}
      </h1>
      <p className="max-w-[58ch] leading-relaxed text-ink-soft">{t("app.access.lead")}</p>

      <div className="grid gap-4 pt-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-line bg-paper p-6">
          <MailOpen className="size-6 text-brand-strong" aria-hidden="true" />
          <h2 className="mt-4 font-semibold text-ink">{t("app.access.inviteTitle")}</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">{t("app.access.inviteBody")}</p>
        </div>
        <div className="rounded-2xl border border-line bg-paper p-6">
          <Sparkles className="size-6 text-brand-strong" aria-hidden="true" />
          <h2 className="mt-4 font-semibold text-ink">{t("app.access.issuerTitle")}</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">{t("app.access.issuerBody")}</p>
          <button
            type="button"
            onClick={activate}
            disabled={pending}
            className={buttonStyles({ size: "sm", className: "mt-5" })}
          >
            {t(pending ? "app.access.activating" : "app.access.activate")}
          </button>
        </div>
      </div>
    </section>
  );
}
