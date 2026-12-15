import { Container } from "@/components/site/Container";
import { getLanguage, getT } from "@/contexts/language/server";
import type { Certificate } from "@/features/certificates";
import { getUserTimeZone } from "@/lib/i18n/server";
import { getSiteUrl } from "@/lib/utils/site-url";
import { checkPageQrSvg } from "../qr";
import { buildLinkedInAddCertUrl } from "../share-helpers";
import {
  certificateValidity,
  checkPath,
  formatCertificateDate,
  formatCheckedAt,
  imageSrc,
} from "../service";
import { CertificateRecord, type RecordRow } from "./CertificateRecord";
import { CertificateViewer, type CertificateSide } from "./CertificateViewer";
import { CheckAnother } from "./CheckAnother";
import { CheckStatusBand } from "./CheckStatusBand";
import { SharePanel } from "./SharePanel";

interface CertificateCheckProps {
  certificate: Certificate;
  /** When the check ran (the request time), shown so screenshots of the page carry a date. */
  checkedAt: Date;
}

/**
 * /cek/[...certificate_no]: proof that a certificate was issued through Certify. Server rendered;
 * only the side switch, downloads and copy/share run in the browser.
 */
export async function CertificateCheck({ certificate, checkedAt }: CertificateCheckProps) {
  const [t, language, timeZone] = await Promise.all([getT(), getLanguage(), getUserTimeZone()]);
  const date = (value: string | null | undefined) => formatCertificateDate(value, language);

  const validity = certificateValidity(certificate.expired_date, checkedAt);
  const expired = validity.kind === "expired";
  const recipient = certificate.members?.name || certificate.name;
  const type =
    certificate.category || certificate.templates?.category || certificate.templates?.name;
  const issued = date(certificate.issue_date);
  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}${checkPath(certificate.certificate_no)}`;
  const linkedInUrl = buildLinkedInAddCertUrl({
    name: type || certificate.name,
    issueDate: certificate.issue_date,
    expiredDate: certificate.expired_date,
    certId: certificate.certificate_no,
    certUrl: pageUrl,
  });

  const front = imageSrc(certificate.certificate_image_url, certificate.updated_at);
  const back = imageSrc(certificate.score_image_url, certificate.updated_at);
  const sides: CertificateSide[] = [
    { src: front, label: t("checkPage.imageFront") },
    { src: back, label: t("checkPage.imageBack") },
  ].filter((side): side is CertificateSide => !!side.src);

  const validityText =
    validity.kind === "permanent"
      ? t("checkPage.validity.permanent")
      : validity.kind === "valid"
        ? t("checkPage.validity.until", { date: date(validity.until) ?? validity.until })
        : t("checkPage.validity.endedOn", { date: date(validity.since) ?? validity.since });

  const rows: RecordRow[] = [
    { label: t("checkPage.number"), value: certificate.certificate_no, number: true },
    { label: t("checkPage.recipient"), value: recipient },
    { label: t("checkPage.organization"), value: certificate.members?.organization ?? "" },
    { label: t("checkPage.type"), value: type ?? "" },
    { label: t("checkPage.issued"), value: issued ?? "" },
    { label: t("checkPage.validity.label"), value: validityText },
  ].filter((row) => row.value);

  return (
    <>
      <CheckStatusBand
        expired={expired}
        title={expired ? t("checkPage.status.expired") : t("checkPage.status.valid")}
        lead={
          expired
            ? t("checkPage.status.expiredLead", { date: date(validity.since) ?? "" })
            : t("checkPage.status.validLead")
        }
        checkedAt={t("checkPage.checkedAt", {
          time: formatCheckedAt(checkedAt, language, timeZone),
        })}
        checkedAtIso={checkedAt.toISOString()}
      />

      <Container className="grid grid-cols-1 gap-8 py-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-12 lg:py-10">
        <div className="min-w-0">
          <h1 className="text-[clamp(1.9rem,1.3rem+2vw,2.75rem)] font-bold leading-[1.1] tracking-[-0.01em] text-ink">
            {recipient}
          </h1>
          {(type || issued) && (
            <p className="mt-3 text-lg text-ink-soft">
              {type && issued
                ? t("checkPage.summary", { type, date: issued })
                : (type ?? t("checkPage.summaryIssued", { date: issued ?? "" }))}
            </p>
          )}

          <div className="mt-6">
            {sides.length > 0 ? (
              <CertificateViewer
                sides={sides}
                alt={t("checkPage.imageAlt", { name: recipient })}
                portrait={certificate.templates?.orientation === "portrait"}
                labels={{ sides: t("checkPage.sides"), fullSize: t("checkPage.fullSize") }}
              />
            ) : (
              <p className="rounded-2xl border border-dashed border-line p-8 text-center text-ink-soft">
                {t("checkPage.noImage")}
              </p>
            )}
          </div>

          {certificate.description && (
            <section aria-labelledby="certificate-notes" className="mt-8 max-w-[65ch]">
              <h2 id="certificate-notes" className="text-lg font-semibold text-ink">
                {t("checkPage.notes")}
              </h2>
              <p className="mt-2 whitespace-pre-line leading-relaxed text-ink-soft">
                {certificate.description}
              </p>
            </section>
          )}
        </div>

        <div className="space-y-6 lg:sticky lg:top-[calc(var(--site-header-height)+2rem)] lg:self-start">
          <CertificateRecord
            heading={t("checkPage.record")}
            rows={rows}
            copyNumberLabels={{
              label: t("checkPage.copyNumber"),
              copied: t("checkPage.numberCopied"),
              failed: t("checkPage.copyFailed"),
            }}
            download={
              front
                ? {
                    certificateNo: certificate.certificate_no,
                    recipientName: recipient,
                    imageUrl: front,
                    backImageUrl: back,
                    pdfUrl: imageSrc(certificate.pdf_url, certificate.updated_at),
                  }
                : null
            }
          />
          <SharePanel
            heading={t("checkPage.share.heading")}
            scanHint={t("checkPage.share.scanHint")}
            qrSvg={await checkPageQrSvg(pageUrl)}
            pageUrl={pageUrl}
            recipientName={recipient}
            certificateNo={certificate.certificate_no}
            linkedInUrl={linkedInUrl}
            linkedInLabel={t("checkPage.share.addToLinkedIn")}
          />
        </div>
      </Container>

      <CheckAnother host={new URL(siteUrl).host} />
    </>
  );
}
