"use client";

import Image from "next/image";
import {
  Copy,
  Download,
  ExternalLink,
  FileImage,
  FileText,
  Maximize2,
  Pencil,
  Send,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { AppSheet } from "@/components/app/AppSheet";
import { ImageLightbox } from "@/components/app/ImageLightbox";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import { useCertificatePanel } from "./CertificatePanelProvider";
import type { CertificateView } from "./types";

interface CertificatePreviewSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  certificate: CertificateView;
}

/** A certificate looked at from the list: its picture, its facts and everything you can do with it. */
export function CertificatePreviewSheet({
  open,
  onOpenChange,
  certificate,
}: CertificatePreviewSheetProps) {
  const { t, language } = useLanguage();
  const panel = useCertificatePanel();
  const [side, setSide] = useState<"front" | "back">("front");
  const [enlarged, setEnlarged] = useState(false);
  const picture = side === "back" ? certificate.scoreImageUrl : certificate.imageUrl;
  const fileName = certificate.certificateNo.replace(/[^\w.-]+/g, "-");
  const date = (value: string) =>
    new Intl.DateTimeFormat(language === "id" ? "id-ID" : "en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(value));

  const facts: Array<[string, string]> = [
    [t("app.certs.panel.recipient"), certificate.name],
    [t("app.certs.panel.email"), certificate.email || "–"],
    [t("app.certs.panel.template"), certificate.templateName || "–"],
    [t("app.certs.panel.category"), certificate.category || "–"],
    [t("app.certs.panel.issued"), date(certificate.issueDate)],
    [
      t("app.certs.panel.validUntil"),
      certificate.expiredDate ? date(certificate.expiredDate) : t("app.certs.noExpiry"),
    ],
  ];

  const footer = (
    <>
      <button
        type="button"
        onClick={() => panel.open("send", certificate)}
        disabled={!certificate.imageUrl}
        className={buttonStyles({ size: "sm" })}
      >
        <Send aria-hidden="true" />
        {t("app.certs.sendEmail")}
      </button>
      {certificate.pdfUrl && (
        <a
          href={certificate.pdfUrl}
          download={`${fileName}.pdf`}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonStyles({ variant: "secondary", size: "sm" })}
        >
          <FileText aria-hidden="true" />
          PDF
        </a>
      )}
      {certificate.imageUrl && (
        <a
          href={certificate.imageUrl}
          download={`${fileName}.png`}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonStyles({ variant: "secondary", size: "sm" })}
        >
          <Download aria-hidden="true" />
          {t("app.certs.panel.image")}
        </a>
      )}
      {panel.canManage && (
        <div className="ml-auto flex gap-1">
          <button
            type="button"
            onClick={() => panel.open("edit", certificate)}
            aria-label={t("common.edit")}
            title={t("common.edit")}
            className={buttonStyles({ variant: "ghost", size: "icon" })}
          >
            <Pencil aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => panel.open("delete", certificate)}
            aria-label={t("common.delete")}
            title={t("common.delete")}
            className={cn(buttonStyles({ variant: "ghost", size: "icon" }), "text-danger")}
          >
            <Trash2 aria-hidden="true" />
          </button>
        </div>
      )}
    </>
  );

  return (
    <AppSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) setSide("front");
        onOpenChange(next);
      }}
      title={certificate.name}
      description={<span className="font-mono text-[0.8125rem]">{certificate.certificateNo}</span>}
      aside={
        <span
          className={cn(
            "rounded-full px-2.5 py-0.5 text-xs font-semibold",
            certificate.expired ? "bg-danger/10 text-danger" : "bg-verified/10 text-verified",
          )}
        >
          {t(certificate.expired ? "app.recent.expired" : "app.recent.valid")}
        </span>
      }
      footer={footer}
    >
      <div className="space-y-5 px-5 py-5">
        <div className="space-y-2.5">
          {certificate.scoreImageUrl && (
            <div
              role="tablist"
              aria-label={t("app.editor.preview.sides")}
              className="inline-flex rounded-lg border border-line bg-surface p-0.5"
            >
              {(["front", "back"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={side === value}
                  onClick={() => setSide(value)}
                  className={cn(
                    "h-7 rounded-md px-3 text-sm font-semibold transition-colors",
                    side === value ? "bg-paper text-ink shadow-sm" : "text-ink-soft hover:text-ink",
                  )}
                >
                  {t(value === "front" ? "app.editor.preview.front" : "app.editor.preview.back")}
                </button>
              ))}
            </div>
          )}
          <div className="group relative grid min-h-52 place-items-center overflow-hidden rounded-xl border border-line bg-surface p-3">
            {picture ? (
              <>
                <button
                  type="button"
                  onClick={() => setEnlarged(true)}
                  aria-label={t("app.lightbox.open")}
                  className="cursor-zoom-in rounded-[3px]"
                >
                  <Image
                    key={picture}
                    src={picture}
                    alt={t("app.certs.panel.alt", { name: certificate.name })}
                    width={1200}
                    height={850}
                    unoptimized
                    className="h-auto max-h-[46dvh] w-auto max-w-full rounded-[3px] bg-paper shadow-[0_8px_24px_-12px_rgb(14_42_71/0.35)]"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => setEnlarged(true)}
                  className="absolute right-2.5 top-2.5 inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-paper/90 px-2.5 text-xs font-semibold text-ink shadow-sm backdrop-blur"
                >
                  <Maximize2 className="size-3.5" aria-hidden="true" />
                  {t("app.lightbox.open")}
                </button>
              </>
            ) : (
              <p className="flex flex-col items-center gap-2 text-sm text-ink-soft">
                <FileImage className="size-6" aria-hidden="true" />
                {t("app.certs.panel.noImage")}
              </p>
            )}
          </div>
        </div>

        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs font-medium text-ink-soft">{label}</dt>
              <dd className="mt-0.5 truncate font-semibold text-ink">{value}</dd>
            </div>
          ))}
        </dl>

        <div>
          <p className="text-xs font-medium text-ink-soft">{t("app.certs.panel.checkLink")}</p>
          <div className="mt-1.5 flex items-center gap-1.5 rounded-[10px] border border-line bg-surface/60 py-1 pl-3 pr-1">
            <span className="min-w-0 flex-1 truncate font-mono text-[0.8125rem] text-ink">
              {certificate.checkUrl}
            </span>
            <button
              type="button"
              onClick={() => void panel.copyLink(certificate)}
              aria-label={t("app.certs.copyLink")}
              title={t("app.certs.copyLink")}
              className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-paper hover:text-ink"
            >
              <Copy className="size-4" aria-hidden="true" />
            </button>
            <a
              href={certificate.checkUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("app.certs.open")}
              title={t("app.certs.open")}
              className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-paper hover:text-ink"
            >
              <ExternalLink className="size-4" aria-hidden="true" />
            </a>
          </div>
          <p className="mt-1.5 text-xs text-ink-soft">{t("app.certs.panel.checkHint")}</p>
        </div>
      </div>
      <ImageLightbox
        open={enlarged}
        onOpenChange={setEnlarged}
        title={t("app.certs.panel.alt", { name: certificate.name })}
        sides={[
          ...(certificate.imageUrl
            ? [{ label: t("app.editor.preview.front"), src: certificate.imageUrl }]
            : []),
          ...(certificate.scoreImageUrl
            ? [{ label: t("app.editor.preview.back"), src: certificate.scoreImageUrl }]
            : []),
        ]}
        initialSide={side === "back" && certificate.imageUrl ? 1 : 0}
      />
    </AppSheet>
  );
}
