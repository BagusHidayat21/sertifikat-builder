import Link from "next/link";
import { Award, MailOpen } from "lucide-react";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";

/**
 * For an account without organizations and without issuer access: join through an invitation
 * or open the recipient portal (/my-certificates). Free self-promotion via /api/subscription/demo
 * has been removed per docs/SAAS_BLUEPRINT.md (M2).
 */
export async function IssuerAccessCard() {
  const t = await getT();

  return (
    <section aria-labelledby="access-title" className="space-y-4">
      <h1 id="access-title" className="text-[1.75rem] font-bold leading-tight text-ink">
        {t("app.access.title")}
      </h1>
      <p className="max-w-[58ch] leading-relaxed text-ink-soft">{t("app.access.lead")}</p>

      <div className="grid grid-cols-1 gap-4 pt-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-line bg-paper p-6">
          <MailOpen className="size-6 text-brand-strong" aria-hidden="true" />
          <h2 className="mt-4 font-semibold text-ink">{t("app.access.inviteTitle")}</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">{t("app.access.inviteBody")}</p>
        </div>
        <div className="rounded-2xl border border-line bg-paper p-6">
          <Award className="size-6 text-brand-strong" aria-hidden="true" />
          <h2 className="mt-4 font-semibold text-ink">{t("app.access.recipientTitle")}</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            {t("app.access.recipientBody")}
          </p>
          <Link
            href="/my-certificates"
            className={buttonStyles({ size: "sm", className: "mt-5" })}
          >
            {t("app.access.openMyCerts")}
          </Link>
        </div>
      </div>
    </section>
  );
}
