import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, CalendarX2 } from "lucide-react";
import { Container } from "@/components/site/Container";
import { getLanguage, getT } from "@/contexts/language/server";
import type { Certificate } from "@/features/certificates";
import { getSiteUrl } from "@/lib/utils/site-url";
import { checkPath, formatCertificateDate, imageSrc, isCertificateExpired } from "../service";
import { CertificateActions } from "./CertificateActions";

interface CertificateCheckProps {
  certificate: Certificate;
}

/**
 * /cek/[...certificate_no]: proof that a certificate was issued through Certify. Server rendered;
 * only the download/share buttons run in the browser.
 */
export async function CertificateCheck({ certificate }: CertificateCheckProps) {
  const t = await getT();
  const language = await getLanguage();
  const expired = isCertificateExpired(certificate.expired_date);
  const recipient = certificate.members?.name || certificate.name;
  const pageUrl = `${getSiteUrl()}${checkPath(certificate.certificate_no)}`;
  const portrait = certificate.templates?.orientation === "portrait";
  const front = imageSrc(certificate.certificate_image_url);
  const back = imageSrc(certificate.score_image_url);
  const images = [
    { src: front, label: t("checkPage.imageFront") },
    { src: back, label: t("checkPage.imageBack") },
  ].filter((image): image is { src: string; label: string } => !!image.src);

  const details = [
    { label: t("checkPage.recipient"), value: recipient },
    { label: t("checkPage.organization"), value: certificate.members?.organization },
    { label: t("checkPage.number"), value: certificate.certificate_no, mono: true },
    {
      label: t("checkPage.type"),
      value: certificate.category || certificate.templates?.category || certificate.templates?.name,
    },
    {
      label: t("checkPage.issued"),
      value: formatCertificateDate(certificate.issue_date, language),
    },
    {
      label: t("checkPage.validUntil"),
      value: formatCertificateDate(certificate.expired_date, language),
    },
  ].filter((item) => !!item.value);

  return (
    <>
      <div className="border-b border-line bg-surface">
        <Container className="py-10 lg:py-14">
          <div className="flex flex-wrap gap-2">
            <p className="inline-flex items-center gap-2 rounded-full bg-verified/10 px-3 py-1 text-sm font-semibold text-verified">
              <BadgeCheck className="size-4" aria-hidden="true" />
              {t("checkPage.valid")}
            </p>
            {expired && (
              <p className="inline-flex items-center gap-2 rounded-full bg-destructive/10 px-3 py-1 text-sm font-semibold text-destructive">
                <CalendarX2 className="size-4" aria-hidden="true" />
                {t("checkPage.expired")}
              </p>
            )}
          </div>
          <h1 className="mt-5 font-display text-[clamp(2rem,1.4rem+2vw,2.75rem)] font-bold leading-[1.1] tracking-[-0.01em] text-ink">
            {recipient}
          </h1>
          <p className="mt-3 max-w-[60ch] text-lg leading-relaxed text-ink-soft">
            {expired ? t("checkPage.leadExpired") : t("checkPage.lead")}
          </p>
        </Container>
      </div>

      <Container className="grid gap-10 py-12 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-14 lg:py-16">
        <div className="space-y-6">
          {images.length === 0 && (
            <p className="rounded-2xl border border-dashed border-line p-10 text-center text-ink-soft">
              {t("checkPage.noImage")}
            </p>
          )}
          {images.map((image) => (
            <figure key={image.src}>
              <div
                className={`relative overflow-hidden rounded-[3px] bg-paper shadow-[0_1px_2px_rgb(14_42_71/0.08),0_20px_40px_-16px_rgb(14_42_71/0.3)] ring-1 ring-line ${portrait ? "mx-auto aspect-[210/297] max-w-md" : "aspect-[297/210]"}`}
              >
                <Image
                  src={image.src}
                  alt={t("checkPage.imageAlt", { name: recipient })}
                  fill
                  sizes="(min-width: 1024px) 60vw, 100vw"
                  className="object-contain"
                  priority={image === images[0]}
                />
              </div>
              {images.length > 1 && (
                <figcaption className="mt-2 text-sm text-ink-soft">{image.label}</figcaption>
              )}
            </figure>
          ))}
        </div>

        <aside className="space-y-8 lg:sticky lg:top-[calc(var(--site-header-height)+2rem)] lg:self-start">
          <dl className="divide-y divide-line border-y border-line">
            {details.map((item) => (
              <div key={item.label} className="flex justify-between gap-6 py-3 text-sm">
                <dt className="shrink-0 text-ink-soft">{item.label}</dt>
                <dd
                  className={`text-right font-medium text-ink ${item.mono ? "break-all font-mono tabular-nums" : ""}`}
                >
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
          {certificate.description && (
            <p className="leading-relaxed text-ink-soft">{certificate.description}</p>
          )}
          <CertificateActions
            pageUrl={pageUrl}
            certificate={{
              certificateNo: certificate.certificate_no,
              recipientName: recipient,
              imageUrl: front,
              backImageUrl: back,
              pdfUrl: imageSrc(certificate.pdf_url),
            }}
          />
          <p className="border-t border-line pt-6 text-sm leading-relaxed text-ink-soft">
            {t("checkPage.trust", { host: new URL(getSiteUrl()).host })}{" "}
            <Link
              href="/search"
              className="font-semibold text-brand-strong underline-offset-4 hover:underline"
            >
              {t("checkPage.checkAnother")}
            </Link>
          </p>
        </aside>
      </Container>
    </>
  );
}
