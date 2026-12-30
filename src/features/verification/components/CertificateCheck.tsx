import { Container } from "@/components/site/Container";
import { getLanguage, getT } from "@/contexts/language/server";
import type { Certificate } from "@/features/certificates";
import { getUserTimeZone } from "@/lib/i18n/server";
import { getSiteUrl } from "@/lib/utils/site-url";
import { checkPageQrSvg } from "../qr";
import { buildLinkedInAddCertUrl } from "../share-helpers";
import {
  certificateValidity,
  certificateVerifyCode,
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
 * /verify/[...certificate_no]: Official proof page for a registered certificate.
 * Clean, flat editorial layout with zero gradients:
 * 1) Compact top status strip (verdict + check timestamp)
 * 2) Tight recipient identity header + balanced 12-col inspection grid (7-col sheet, 5-col record & share)
 * 3) Compact check-another bar anchored to the official host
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
  const pageUrl = `${siteUrl}${checkPath(certificateVerifyCode(certificate))}`;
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

  const summary =
    type && issued
      ? t("checkPage.summary", { type, date: issued })
      : (type ?? (issued ? t("checkPage.summaryIssued", { date: issued }) : null));

  const copyNumberLabels = {
    label: t("checkPage.copyNumber"),
    copied: t("checkPage.numberCopied"),
    failed: t("checkPage.copyFailed"),
  };

  const rows: RecordRow[] = (
    [
      { label: t("checkPage.number"), value: certificate.certificate_no, number: true },
      { label: t("checkPage.recipient"), value: recipient },
      { label: t("checkPage.organization"), value: certificate.members?.organization ?? "" },
      { label: t("checkPage.type"), value: type ?? "" },
      { label: t("checkPage.issued"), value: issued ?? "" },
      {
        label: t("checkPage.validity.label"),
        value: validityText,
        tone: expired ? "danger" : "verified",
      },
    ] satisfies RecordRow[]
  ).filter((row) => row.value);

  const qrSvg = await checkPageQrSvg(pageUrl);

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

      <div className="bg-paper">
        <Container className="py-6 sm:py-8 lg:py-10">
          {/* Recipient Identity Header */}
          <div className="border-b border-line pb-5">
            <h1 className="text-balance text-[clamp(1.65rem,2.6vw,2.35rem)] font-bold leading-[1.1] tracking-[-0.03em] text-ink">
              {recipient}
            </h1>
            {summary && <p className="mt-1.5 text-sm text-ink-soft sm:text-base">{summary}</p>}
          </div>

          {/* Balanced 12-Col Inspection Grid */}
          <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
            {/* Left 7 Cols: Certificate Sheet + Optional Notes */}
            <div className="min-w-0 lg:col-span-7">
              {sides.length > 0 ? (
                <CertificateViewer
                  sides={sides}
                  alt={t("checkPage.imageAlt", { name: recipient })}
                  portrait={certificate.templates?.orientation === "portrait"}
                  labels={{ sides: t("checkPage.sides"), fullSize: t("checkPage.fullSize") }}
                />
              ) : (
                <div className="rounded-xl border border-dashed border-line bg-surface p-10 text-center text-sm text-ink-soft">
                  {t("checkPage.noImage")}
                </div>
              )}

              {certificate.description && (
                <section
                  aria-labelledby="certificate-notes"
                  className="mt-6 border-t border-line pt-5"
                >
                  <h2 id="certificate-notes" className="text-sm font-semibold text-ink">
                    {t("checkPage.notes")}
                  </h2>
                  <p className="mt-2 max-w-[65ch] whitespace-pre-line text-sm leading-relaxed text-ink-soft">
                    {certificate.description}
                  </p>
                </section>
              )}
            </div>

            {/* Right 5 Cols: Official Record + Share & QR */}
            <div className="space-y-4 lg:sticky lg:top-[calc(var(--site-header-height)+1.5rem)] lg:col-span-5">
              <CertificateRecord
                heading={t("checkPage.record")}
                rows={rows}
                copyNumberLabels={copyNumberLabels}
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
                qrSvg={qrSvg}
                pageUrl={pageUrl}
                recipientName={recipient}
                certificateNo={certificate.certificate_no}
                linkedInUrl={linkedInUrl}
                linkedInLabel={t("checkPage.share.addToLinkedIn")}
              />
            </div>
          </div>
        </Container>
      </div>

      <CheckAnother host={new URL(siteUrl).host} />
    </>
  );
}
