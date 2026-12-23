import Link from "next/link";
import {
  ArrowRight,
  Award,
  Building2,
  CheckCircle2,
  ChevronRight,
  MailOpen,
  MailWarning,
  Plus,
  Search,
  ShieldCheck,
} from "lucide-react";
import { OrgMark } from "@/components/app/OrgMark";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { getLanguage, getT } from "@/contexts/language/server";
import {
  certificateValidity,
  checkPath,
  formatCertificateDate,
} from "@/features/verification/service";
import type { Organization } from "@/lib/auth/session-types";
import { cn } from "@/lib/utils";
import { JoinByInviteForm } from "./JoinByInviteForm";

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
  const hasCerts = certificateCount > 0;
  const greetingName = name?.trim() || email?.split("@")[0] || "";

  return (
    <div className="space-y-6">
      {/* Header */}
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

      {/* Summary metrics */}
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
          <p className="mt-3 text-2xl font-bold tabular-nums text-ink">{organizations.length}</p>
          {organizations.length > 0 ? (
            <p className="mt-1 text-xs text-ink-soft">
              {t("app.access.statOrgsJoined", { count: organizations.length })}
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

      {/* Connected organizations (when user has >= 1 org) */}
      {organizations.length > 0 && (
        <section className="rounded-2xl border border-line bg-paper p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-ink">{t("app.org.yours")}</h2>
              <p className="mt-0.5 text-sm text-ink-soft">{t("app.access.orgsSectionLead")}</p>
            </div>
            {canCreate && (
              <Link
                href="/dashboard/new"
                className={buttonStyles({ variant: "secondary", size: "sm" })}
              >
                <Plus aria-hidden="true" />
                {t("app.org.create")}
              </Link>
            )}
          </div>
          <ul className="mt-4 divide-y divide-line overflow-hidden rounded-xl border border-line">
            {organizations.map((org) => (
              <li key={org.slug}>
                <Link
                  href={orgHref(org.slug)}
                  className="group flex items-center gap-3.5 px-4 py-3 transition-colors hover:bg-surface/70"
                >
                  <OrgMark name={org.name} logoUrl={org.logoUrl} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">
                      {org.name}
                    </span>
                    <span className="block text-xs text-ink-soft sm:hidden">
                      {t(`app.role.${org.role}`)}
                    </span>
                  </span>
                  <span className="hidden shrink-0 rounded-full border border-line px-2.5 py-0.5 text-xs font-medium text-ink-soft sm:inline">
                    {t(`app.role.${org.role}`)}
                  </span>
                  <ChevronRight
                    className="size-4 shrink-0 text-ink-soft transition-transform motion-safe:group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Main balanced grid: My certificates + Join organization */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        <section className="flex min-w-0 flex-col rounded-2xl border border-line bg-paper p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-ink">{t("app.access.recipientTitle")}</h2>
              <p className="mt-1 text-sm text-ink-soft">{t("app.access.recipientBody")}</p>
            </div>
            <span
              className={cn(
                "inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums",
                !emailConfirmed
                  ? "bg-warning/10 text-warning"
                  : hasCerts
                    ? "bg-verified/10 text-verified"
                    : "bg-surface text-ink-soft",
              )}
            >
              {!emailConfirmed
                ? t("app.access.emailUnconfirmed")
                : hasCerts
                  ? t("app.access.certCount", { count: certificateCount })
                  : t("app.access.certCountNone")}
            </span>
          </div>

          {!emailConfirmed ? (
            <div
              role="alert"
              className="mt-5 flex flex-col gap-3 rounded-xl border border-warning/30 bg-warning/10 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-start gap-3">
                <MailWarning className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
                <p className="text-sm leading-relaxed text-ink">
                  {t("app.access.unconfirmedNote")}
                </p>
              </div>
              <Link
                href="/account"
                className={buttonStyles({
                  size: "sm",
                  className: "shrink-0 self-start sm:self-center",
                })}
              >
                {t("app.access.accountSettings")}
              </Link>
            </div>
          ) : recentCertificates.length > 0 ? (
            <div className="mt-5 space-y-4">
              <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
                {recentCertificates.map((cert) => {
                  const validity = certificateValidity(cert.expiredDate, today);
                  return (
                    <li key={cert.id}>
                      <Link
                        href={checkPath(cert.certificateNo)}
                        className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface/70"
                      >
                        <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface text-brand-strong">
                          <Award className="size-4" aria-hidden="true" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-ink">{cert.title}</p>
                          <p className="truncate text-xs text-ink-soft">
                            {[cert.tenantName, formatCertificateDate(cert.issueDate, language)]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "hidden shrink-0 rounded-full px-2 py-0.5 text-[0.6875rem] font-medium sm:inline-flex",
                            validity.kind === "expired"
                              ? "bg-danger/10 text-danger"
                              : "bg-verified/10 text-verified",
                          )}
                        >
                          {t(
                            validity.kind === "expired"
                              ? "app.access.certExpired"
                              : "app.access.certValid",
                          )}
                        </span>
                        <ChevronRight
                          className="size-4 shrink-0 text-ink-soft transition-transform motion-safe:group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <Link href="/my-certificates" className={buttonStyles({ size: "sm" })}>
                {t("app.access.openMyCerts")}
                <ArrowRight aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="mt-5 rounded-xl border border-dashed border-line bg-surface/50 px-5 py-7 text-center">
              <div className="mx-auto grid size-10 place-items-center rounded-xl bg-paper text-brand-strong">
                <Award className="size-5" aria-hidden="true" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-ink">
                {t("app.access.emptyCertsTitle")}
              </h3>
              <p className="mx-auto mt-1 max-w-[44ch] text-xs leading-relaxed text-ink-soft">
                {t("app.access.emptyCertsLead", { email: email ?? "" })}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Link href="/my-certificates" className={buttonStyles({ size: "sm" })}>
                  {t("app.access.openMyCerts")}
                </Link>
                <Link href="/search" className={buttonStyles({ variant: "secondary", size: "sm" })}>
                  <Search aria-hidden="true" />
                  {t("app.access.verifyLink")}
                </Link>
              </div>
            </div>
          )}
        </section>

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

      {/* Quick verify */}
      <section className="rounded-2xl border border-line bg-paper p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand-strong">
            <Search className="size-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-ink">{t("app.access.verifyTitle")}</h2>
            <p className="mt-0.5 text-sm text-ink-soft">{t("app.access.verifyLead")}</p>
          </div>
        </div>
        <form action="/search" method="GET" className="mt-4">
          <label htmlFor="dashboard-verify-q" className="sr-only">
            {t("app.access.verifyLabel")}
          </label>
          <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface/60 p-1.5 transition-colors focus-within:border-brand focus-within:bg-paper focus-within:ring-4 focus-within:ring-brand/15 sm:flex-row sm:items-center sm:pl-3.5">
            <div className="flex min-w-0 flex-1 items-center gap-2.5 px-2 sm:px-0">
              <Search className="size-4 shrink-0 text-ink-soft" aria-hidden="true" />
              <input
                id="dashboard-verify-q"
                name="q"
                type="search"
                required
                autoComplete="off"
                spellCheck={false}
                placeholder={t("app.access.verifyPlaceholder")}
                className="h-9 min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-soft/80 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
              />
            </div>
            <button
              type="submit"
              className={buttonStyles({ size: "sm", className: "h-9 w-full shrink-0 sm:w-auto" })}
            >
              {t("app.access.verifySubmit")}
              <ArrowRight aria-hidden="true" />
            </button>
          </div>
        </form>
        <p className="mt-2 text-xs text-ink-soft">{t("app.access.verifyHint")}</p>
      </section>
    </div>
  );
}
