import Link from "next/link";
import { Award, MailOpen } from "lucide-react";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";

interface IssuerAccessCardProps {
  emailConfirmed?: boolean;
  certificateCount?: number;
}

/**
 * For an account without organizations and without issuer access: join through an invitation
 * or open the recipient portal (/my-certificates). Free self-promotion via /api/subscription/demo
 * has been removed per docs/SAAS_BLUEPRINT.md (M2).
 */
export async function IssuerAccessCard({
  emailConfirmed = true,
  certificateCount,
}: IssuerAccessCardProps) {
  const t = await getT();

  const statusBadge = !emailConfirmed
    ? {
        label: t("app.access.emailUnconfirmed"),
        className: "bg-warning/10 text-warning",
      }
    : typeof certificateCount === "number"
      ? {
          label:
            certificateCount > 0
              ? t("app.access.certCount", { count: certificateCount })
              : t("app.access.certCountNone"),
          className:
            certificateCount > 0
              ? "bg-verified/10 text-verified"
              : "bg-surface text-ink-soft",
        }
      : null;

  return (
    <section aria-labelledby="access-title" className="space-y-4">
      <h1 id="access-title" className="text-[1.75rem] font-bold leading-tight text-ink">
        {t("app.access.title")}
      </h1>
      <p className="max-w-[58ch] leading-relaxed text-ink-soft">{t("app.access.lead")}</p>

      <div className="grid grid-cols-1 gap-4 pt-4 sm:grid-cols-2">
        <div className="flex flex-col rounded-2xl border border-line bg-paper p-6">
          <MailOpen className="size-6 text-brand-strong" aria-hidden="true" />
          <h2 className="mt-4 font-semibold text-ink">{t("app.access.inviteTitle")}</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">{t("app.access.inviteBody")}</p>
        </div>
        <div className="flex flex-col rounded-2xl border border-line bg-paper p-6">
          <div className="flex items-start justify-between gap-3">
            <Award className="size-6 shrink-0 text-brand-strong" aria-hidden="true" />
            {statusBadge && (
              <span
                className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums ${statusBadge.className}`}
              >
                {statusBadge.label}
              </span>
            )}
          </div>
          <h2 className="mt-4 font-semibold text-ink">{t("app.access.recipientTitle")}</h2>
          <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-soft">
            {t("app.access.recipientBody")}
          </p>
          <Link
            href="/my-certificates"
            className={buttonStyles({ size: "sm", className: "mt-5 self-start" })}
          >
            {t("app.access.openMyCerts")}
          </Link>
        </div>
      </div>
    </section>
  );
}
