import type { Metadata } from "next";
import Link from "next/link";
import type { Route } from "next";
import { Award, Download, ExternalLink, Search } from "lucide-react";
import { AccountFrame } from "@/components/app/AccountFrame";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { buttonStyles } from "@/components/site/button-styles";
import { getLanguage, getT } from "@/contexts/language/server";
import { listMyCertificates } from "@/features/verification/server";
import {
  certificateValidity,
  checkPath,
  formatCertificateDate,
  imageSrc,
} from "@/features/verification/service";
import { requireViewer } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t("app.myCerts.title"),
    robots: { index: false, follow: false },
  };
}

/**
 * Recipient portal (/my-certificates): lets any signed-in user (including role `user`) view,
 * verify, and download certificates issued to their confirmed email address across organizations.
 */
export default async function MyCertificatesPage() {
  const viewer = await requireViewer("/my-certificates");
  const [t, language, result] = await Promise.all([
    getT(),
    getLanguage(),
    listMyCertificates(),
  ]);
  const { items, error } = result;
  const today = new Date();

  return (
    <AccountFrame viewer={viewer} wide>
      <AppPageHeader
        title={t("app.myCerts.title")}
        description={t("app.myCerts.lead", { email: viewer.email })}
      />

      {error ? (
        <section className="rounded-2xl border border-danger/30 bg-danger/5 px-6 py-10 text-center">
          <h2 className="text-base font-semibold text-ink">{t("app.myCerts.errorTitle")}</h2>
          <p className="mx-auto mt-1.5 max-w-[46ch] text-sm leading-relaxed text-ink-soft">
            {t("app.myCerts.errorLead")}
          </p>
        </section>
      ) : items.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-line bg-paper px-6 py-12 text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-xl bg-surface text-brand-strong">
            <Award className="size-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-ink">{t("app.myCerts.emptyTitle")}</h2>
          <p className="mx-auto mt-1.5 max-w-[46ch] text-sm leading-relaxed text-ink-soft">
            {t("app.myCerts.emptyLead")}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/search" className={buttonStyles({ variant: "secondary", size: "sm" })}>
              <Search aria-hidden="true" />
              {t("app.myCerts.searchCta")}
            </Link>
            <Link href="/dashboard" className={buttonStyles({ variant: "ghost", size: "sm" })}>
              {t("app.myCerts.backDashboard")}
            </Link>
          </div>
        </section>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((cert) => {
            const validity = certificateValidity(cert.expired_date, today);
            const expired = validity.kind === "expired";
            const thumb = imageSrc(
              cert.certificate_thumbnail_url || cert.certificate_image_url,
              cert.updated_at,
            );
            const pdf = imageSrc(cert.pdf_url, cert.updated_at);
            const issued = formatCertificateDate(cert.issue_date, language);
            const label = cert.category || cert.template_name || cert.certificate_no;

            return (
              <li
                key={cert.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-line bg-paper"
              >
                <div className="flex flex-1 gap-4 p-4">
                  <div className="h-20 w-28 shrink-0 overflow-hidden rounded-lg border border-line bg-surface">
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={thumb}
                        alt={cert.certificate_no}
                        className="size-full object-cover"
                      />
                    ) : (
                      <div className="grid size-full place-items-center text-ink-soft">
                        <Award className="size-5" aria-hidden="true" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                          expired
                            ? "bg-danger/10 text-danger"
                            : "bg-verified/10 text-verified"
                        }`}
                      >
                        {t(expired ? "app.myCerts.expired" : "app.myCerts.valid")}
                      </span>
                      {cert.tenant_name && (
                        <span className="truncate text-xs text-ink-soft">{cert.tenant_name}</span>
                      )}
                    </div>
                    <h2 className="mt-1.5 truncate text-sm font-semibold text-ink">{label}</h2>
                    <p className="mt-0.5 truncate font-mono text-xs text-ink-soft">
                      {cert.certificate_no}
                    </p>
                    {issued && (
                      <p className="mt-1 text-xs text-ink-soft">
                        {t("app.myCerts.issued", { date: issued })}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 border-t border-line bg-surface/50 px-4 py-2.5">
                  <Link
                    href={checkPath(cert.certificate_no) as Route}
                    className={buttonStyles({ variant: "secondary", size: "sm" })}
                  >
                    <ExternalLink aria-hidden="true" />
                    {t("app.myCerts.view")}
                  </Link>
                  {pdf && (
                    <a
                      href={pdf}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonStyles({ variant: "ghost", size: "sm" })}
                    >
                      <Download aria-hidden="true" />
                      {t("app.myCerts.downloadPdf")}
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </AccountFrame>
  );
}
