import Link from "next/link";
import { ArrowRight, Award, Building2, MailWarning, Plus, ShieldCheck } from "lucide-react";
import type { getT } from "@/contexts/language/server";
import { cn } from "@/lib/utils";

type TranslateFn = Awaited<ReturnType<typeof getT>>;

interface AccessSummaryStatsProps {
  t: TranslateFn;
  certificateCount: number;
  organizationCount: number;
  canCreate: boolean;
  emailConfirmed: boolean;
  email?: string;
}

export function AccessSummaryStats({
  t,
  certificateCount,
  organizationCount,
  canCreate,
  emailConfirmed,
  email,
}: AccessSummaryStatsProps) {
  return (
    <section
      aria-label={t("app.access.summaryLabel")}
      className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4"
    >
      <Link
        href="/my-certificates"
        className="group rounded-2xl border border-line bg-paper p-5 transition-colors hover:border-brand/50"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-ink-soft">{t("app.access.statCerts")}</span>
          <Award className="size-5 text-brand-strong" aria-hidden="true" />
        </div>
        <p className="mt-3 text-2xl font-bold tabular-nums text-ink">{certificateCount}</p>
        <p className="mt-1 flex items-center gap-1 text-xs font-medium text-brand-strong group-hover:underline">
          {t("app.access.openMyCerts")}
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </p>
      </Link>

      <div className="rounded-2xl border border-line bg-paper p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-ink-soft">{t("app.access.statOrgs")}</span>
          <Building2 className="size-5 text-ink-soft" aria-hidden="true" />
        </div>
        <p className="mt-3 text-2xl font-bold tabular-nums text-ink">{organizationCount}</p>
        {organizationCount > 0 ? (
          <p className="mt-1 text-xs text-ink-soft">
            {t("app.access.statOrgsJoined", { count: organizationCount })}
          </p>
        ) : canCreate ? (
          <Link
            href="/dashboard/new"
            className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-brand-strong hover:underline"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            {t("app.org.create")}
          </Link>
        ) : (
          <p className="mt-1 text-xs text-ink-soft">{t("app.access.statOrgsHint")}</p>
        )}
      </div>

      <div className="min-w-0 rounded-2xl border border-line bg-paper p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-ink-soft">{t("app.access.statEmail")}</span>
          {emailConfirmed ? (
            <ShieldCheck className="size-5 text-verified" aria-hidden="true" />
          ) : (
            <MailWarning className="size-5 text-warning" aria-hidden="true" />
          )}
        </div>
        <p
          className={cn(
            "mt-3 text-lg font-bold",
            emailConfirmed ? "text-verified" : "text-warning",
          )}
        >
          {t(emailConfirmed ? "app.access.statEmailVerified" : "app.access.statEmailPending")}
        </p>
        {email && (
          <p className="mt-1 truncate text-xs text-ink-soft" title={email}>
            {email}
          </p>
        )}
      </div>
    </section>
  );
}
