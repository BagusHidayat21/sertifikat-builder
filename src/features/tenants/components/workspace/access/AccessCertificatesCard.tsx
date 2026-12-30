import Link from "next/link";
import { ArrowRight, Award, ChevronRight, MailWarning, Search } from "lucide-react";
import { buttonStyles } from "@/components/site/button-styles";
import type { getLanguage, getT } from "@/contexts/language/server";
import {
  certificateValidity,
  checkPath,
  formatCertificateDate,
} from "@/features/verification/service";
import { cn } from "@/lib/utils";
import type { RecentCertificateSummary } from "../IssuerAccessCard";

type TranslateFn = Awaited<ReturnType<typeof getT>>;
type Language = Awaited<ReturnType<typeof getLanguage>>;

interface AccessCertificatesCardProps {
  t: TranslateFn;
  language: Language;
  today: Date;
  emailConfirmed: boolean;
  email?: string;
  certificateCount: number;
  recentCertificates: RecentCertificateSummary[];
}

export function AccessCertificatesCard({
  t,
  language,
  today,
  emailConfirmed,
  email,
  certificateCount,
  recentCertificates,
}: AccessCertificatesCardProps) {
  const hasCerts = certificateCount > 0;

  return (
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
            <p className="text-sm leading-relaxed text-ink">{t("app.access.unconfirmedNote")}</p>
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
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[460px] border-collapse text-left text-sm">
              <thead className="border-b border-line bg-surface/60 text-xs font-semibold text-ink-soft">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    {t("app.recipients.col.certificates")}
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    {t("app.org.name")}
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    {t("app.certs.filter.dateLabel")}
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    {t("app.certs.filter.status")}
                  </th>
                  <th scope="col" className="w-10 px-3 py-2.5 text-right">
                    <span className="sr-only">{t("app.list.actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {recentCertificates.map((cert) => {
                  const validity = certificateValidity(cert.expiredDate, today);
                  return (
                    <tr key={cert.id} className="group transition-colors hover:bg-surface/60">
                      <td className="px-4 py-3">
                        <Link
                          href={checkPath(cert.checkNumber || cert.certificateNo)}
                          className="flex items-center gap-3 font-medium text-ink hover:text-brand-strong"
                        >
                          <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-brand-strong">
                            <Award className="size-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">{cert.title}</p>
                            <p className="truncate font-mono text-xs text-ink-soft">
                              {cert.certificateNo}
                            </p>
                          </div>
                        </Link>
                      </td>
                      <td className="max-w-[160px] truncate px-4 py-3 text-xs text-ink-soft">
                        {cert.tenantName || "—"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-ink-soft tabular-nums">
                        {formatCertificateDate(cert.issueDate, language) || "—"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2 py-0.5 text-[0.6875rem] font-medium",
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
                      </td>
                      <td className="px-3 py-3 text-right">
                        <Link
                          href={checkPath(cert.checkNumber || cert.certificateNo)}
                          aria-label={cert.title}
                          className="inline-flex text-ink-soft transition-colors group-hover:text-ink"
                        >
                          <ChevronRight className="size-4" aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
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
          <h3 className="mt-3 text-sm font-semibold text-ink">{t("app.access.emptyCertsTitle")}</h3>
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
  );
}
