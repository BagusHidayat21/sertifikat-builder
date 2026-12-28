import Link from "next/link";
import { CheckCircle2, MailOpen, MailWarning, Plus } from "lucide-react";
import { buttonStyles } from "@/components/site/button-styles";
import { getLanguage, getT } from "@/contexts/language/server";
import type { Organization } from "@/lib/auth/session-types";
import { cn } from "@/lib/utils";
import { JoinByInviteForm } from "./JoinByInviteForm";
import { AccessCertificatesCard } from "./access/AccessCertificatesCard";
import { AccessOrganizationsList } from "./access/AccessOrganizationsList";
import { AccessQuickVerifyCard } from "./access/AccessQuickVerifyCard";
import { AccessSummaryStats } from "./access/AccessSummaryStats";

export interface RecentCertificateSummary {
  id: string;
  certificateNo: string;
  title: string;
  tenantName: string | null;
  issueDate: string;
  expiredDate: string | null;
}

interface IssuerAccessCardProps {
  name?: string;
  email?: string;
  emailConfirmed?: boolean;
  organizations?: Organization[];
  canCreate?: boolean;
  certificateCount?: number;
  recentCertificates?: RecentCertificateSummary[];
}

/**
 * Personal dashboard hub (`/dashboard?semua=1` or `/dashboard` when the user has 0 organizations):
 * shows summary KPIs, connected organizations (if any), recipient certificates preview,
 * join-by-invitation form, and quick certificate number verification.
 */
export async function IssuerAccessCard({
  name,
  email,
  emailConfirmed = true,
  organizations = [],
  canCreate = false,
  certificateCount = 0,
  recentCertificates = [],
}: IssuerAccessCardProps) {
  const [t, language] = await Promise.all([getT(), getLanguage()]);
  const today = new Date();
  const greetingName = name?.trim() || email?.split("@")[0] || "";

  return (
    <div className="space-y-6">
      <section
        aria-labelledby="access-title"
        className="flex flex-col gap-4 rounded-2xl border border-line bg-paper p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
      >
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1
              id="access-title"
              className="text-2xl font-bold leading-tight text-ink sm:text-[1.75rem]"
            >
              {greetingName
                ? t("app.access.greeting", { name: greetingName })
                : t("app.access.title")}
            </h1>
            <span
              className={cn(
                "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
                emailConfirmed ? "bg-verified/10 text-verified" : "bg-warning/10 text-warning",
              )}
            >
              {emailConfirmed ? (
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
              ) : (
                <MailWarning className="size-3.5" aria-hidden="true" />
              )}
              {t(emailConfirmed ? "app.access.emailVerified" : "app.access.emailUnconfirmed")}
            </span>
          </div>
          <p className="max-w-[65ch] text-sm leading-relaxed text-ink-soft sm:text-[0.9375rem]">
            {t("app.access.lead")}
          </p>
        </div>
        {canCreate && (
          <div className="shrink-0">
            <Link
              href="/dashboard/new"
              className={buttonStyles({ size: "sm", className: "w-full sm:w-auto" })}
            >
              <Plus aria-hidden="true" />
              {t("app.org.create")}
            </Link>
          </div>
        )}
      </section>

      <AccessSummaryStats
        t={t}
        certificateCount={certificateCount}
        organizationCount={organizations.length}
        canCreate={canCreate}
        emailConfirmed={emailConfirmed}
        email={email}
      />

      <AccessOrganizationsList t={t} organizations={organizations} canCreate={canCreate} />

      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        <AccessCertificatesCard
          t={t}
          language={language}
          today={today}
          emailConfirmed={emailConfirmed}
          email={email}
          certificateCount={certificateCount}
          recentCertificates={recentCertificates}
        />

        <section className="flex min-w-0 flex-col rounded-2xl border border-line bg-paper p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-start gap-3">
            <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand-strong">
              <MailOpen className="size-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-ink">{t("app.access.inviteTitle")}</h2>
              <p className="mt-0.5 text-sm leading-relaxed text-ink-soft">
                {t("app.access.inviteBody")}
              </p>
            </div>
          </div>
          <JoinByInviteForm />
          <p className="mt-auto pt-4 text-xs leading-relaxed text-ink-soft">
            {t("app.access.inviteNote")}
          </p>
        </section>
      </div>

      <AccessQuickVerifyCard t={t} />
    </div>
  );
}
