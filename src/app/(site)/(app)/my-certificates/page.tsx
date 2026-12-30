import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, Award, MailWarning, RotateCw, Search } from "lucide-react";
import { PersonalShell } from "@/components/app/PersonalShell";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { buttonStyles } from "@/components/site/button-styles";
import { getLanguage, getT } from "@/contexts/language/server";
import {
  MyCertificatesList,
  type MyCertificateItem,
} from "@/features/verification/components/MyCertificatesList";
import { listMyCertificates } from "@/features/verification/server";
import {
  certificateValidity,
  checkPath,
  formatCertificateDate,
  imageSrc,
} from "@/features/verification/service";
import { requireViewer } from "@/lib/auth/session";
import { getSiteUrl } from "@/lib/utils/site-url";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t("app.myCerts.title"),
    robots: { index: false, follow: false },
  };
}

/**
 * Recipient portal (/my-certificates): lets any signed-in user (including role `user`) view,
 * search, filter, verify, share, and download certificates issued to their confirmed email address
 * across organizations.
 */
export default async function MyCertificatesPage() {
  const viewer = await requireViewer("/my-certificates");
  const [t, language] = await Promise.all([getT(), getLanguage()]);

  // Skip the RPC when the email is unconfirmed: `list_my_certificates()` intentionally returns no
  // rows until `auth.users.email_confirmed_at` is set, so we show an explicit warning instead.
  const result = viewer.emailConfirmed ? await listMyCertificates() : { items: [], error: false };

  const origin = getSiteUrl();
  const today = new Date();

  const viewItems: MyCertificateItem[] = result.items.map((cert) => {
    const validity = certificateValidity(cert.expired_date, today);
    const verifyPath = checkPath(cert.check_number || cert.certificate_no);
    return {
      id: cert.id,
      certificateNo: cert.certificate_no,
      title: cert.category || cert.template_name || cert.certificate_no,
      recipientName: cert.name,
      tenantName: cert.tenant_name,
      templateName: cert.template_name,
      expired: validity.kind === "expired",
      issuedLabel: formatCertificateDate(cert.issue_date, language),
      expiryLabel: formatCertificateDate(cert.expired_date, language),
      thumbUrl: imageSrc(
        cert.certificate_thumbnail_url || cert.certificate_image_url,
        cert.updated_at,
      ),
      pdfHref: imageSrc(cert.pdf_url, cert.updated_at),
      verifyPath,
      verifyUrl: `${origin}${verifyPath}`,
    };
  });

  return (
    <PersonalShell viewer={viewer} title={t("app.myCerts.title")}>
      <AppPageHeader
        title={t("app.myCerts.title")}
        description={t("app.myCerts.lead", { email: viewer.email })}
      />

      {!viewer.emailConfirmed ? (
        <section
          role="alert"
          className="rounded-2xl border border-warning/30 bg-warning/10 px-6 py-10 text-center"
        >
          <div className="mx-auto grid size-12 place-items-center rounded-xl bg-paper text-warning">
            <MailWarning className="size-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-ink">
            {t("app.myCerts.unconfirmedTitle")}
          </h2>
          <p className="mx-auto mt-1.5 max-w-[50ch] text-sm leading-relaxed text-ink-soft">
            {t("app.myCerts.unconfirmedLead", { email: viewer.email })}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/account" className={buttonStyles({ size: "sm" })}>
              {t("app.myCerts.goAccount")}
            </Link>
            <Link href="/search" className={buttonStyles({ variant: "secondary", size: "sm" })}>
              <Search aria-hidden="true" />
              {t("app.myCerts.searchCta")}
            </Link>
          </div>
        </section>
      ) : result.error ? (
        <section
          role="alert"
          className="rounded-2xl border border-danger/30 bg-danger/5 px-6 py-10 text-center"
        >
          <div className="mx-auto grid size-12 place-items-center rounded-xl bg-paper text-danger">
            <AlertTriangle className="size-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-ink">{t("app.myCerts.errorTitle")}</h2>
          <p className="mx-auto mt-1.5 max-w-[46ch] text-sm leading-relaxed text-ink-soft">
            {t("app.myCerts.errorLead")}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <a
              href="/my-certificates"
              className={buttonStyles({ variant: "secondary", size: "sm" })}
            >
              <RotateCw aria-hidden="true" />
              {t("app.myCerts.retry")}
            </a>
            <Link href="/search" className={buttonStyles({ variant: "ghost", size: "sm" })}>
              <Search aria-hidden="true" />
              {t("app.myCerts.searchCta")}
            </Link>
          </div>
        </section>
      ) : viewItems.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-line bg-paper px-6 py-12 text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-xl bg-surface text-brand-strong">
            <Award className="size-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-ink">{t("app.myCerts.emptyTitle")}</h2>
          <p className="mx-auto mt-1.5 max-w-[46ch] text-sm leading-relaxed text-ink-soft">
            {t("app.myCerts.emptyLead", { email: viewer.email })}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/search" className={buttonStyles({ variant: "secondary", size: "sm" })}>
              <Search aria-hidden="true" />
              {t("app.myCerts.searchCta")}
            </Link>
            <Link
              href="/dashboard?semua=1"
              className={buttonStyles({ variant: "ghost", size: "sm" })}
            >
              {t("app.myCerts.backDashboard")}
            </Link>
          </div>
        </section>
      ) : (
        <MyCertificatesList items={viewItems} />
      )}
    </PersonalShell>
  );
}
