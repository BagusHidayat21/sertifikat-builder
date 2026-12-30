"use client";

import Image from "next/image";
import {
  Check,
  Download,
  ExternalLink,
  Eye,
  FileImage,
  FileText,
  Link2,
  Mail,
  MoreHorizontal,
  Pencil,
  Printer,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/app/Menu";
import { useLanguage } from "@/contexts/language";
import { useCertificatePanel } from "./CertificatePanelProvider";
import type { CertificateView } from "./types";

/** The "⋯" menu of a certificate: preview first, then files, sharing, edit and delete. */
export function CertificateActions({ certificate }: { certificate: CertificateView }) {
  const { t } = useLanguage();
  const panel = useCertificatePanel();
  const fileName = certificate.certificateNo.replace(/[^\w.-]+/g, "-");

  return (
    <Menu>
      <MenuTrigger
        aria-label={t("app.list.actionsFor", { name: certificate.name })}
        className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-surface hover:text-ink data-[state=open]:bg-surface"
      >
        <MoreHorizontal className="size-4" aria-hidden="true" />
      </MenuTrigger>
      <MenuContent align="end" className="min-w-52">
        <MenuItem onSelect={() => panel.open("preview", certificate)}>
          <Eye className="text-ink-soft" aria-hidden="true" />
          {t("app.certs.preview")}
        </MenuItem>
        {certificate.imageUrl && (
          <MenuItem asChild>
            <a
              href={certificate.imageUrl}
              download={`${fileName}.png`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Download className="text-ink-soft" aria-hidden="true" />
              {t("app.certs.downloadImage")}
            </a>
          </MenuItem>
        )}
        {certificate.pdfUrl && (
          <MenuItem asChild>
            <a
              href={certificate.pdfUrl}
              download={`${fileName}.pdf`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <FileText className="text-ink-soft" aria-hidden="true" />
              {t("app.certs.downloadPdf")}
            </a>
          </MenuItem>
        )}
        <MenuSeparator />
        <MenuItem onSelect={() => panel.open("send", certificate)} disabled={!certificate.imageUrl}>
          <Mail className="text-ink-soft" aria-hidden="true" />
          {t("app.certs.sendEmail")}
        </MenuItem>
        <MenuItem onSelect={() => void panel.copyLink(certificate)}>
          <Link2 className="text-ink-soft" aria-hidden="true" />
          {t("app.certs.copyLink")}
        </MenuItem>
        <MenuItem asChild>
          <a href={certificate.checkUrl} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="text-ink-soft" aria-hidden="true" />
            {t("app.certs.open")}
          </a>
        </MenuItem>
        {panel.canManage && (
          <MenuItem
            onSelect={() =>
              panel.openPrint({
                certificateIds: [certificate.id],
                label: certificate.certificateNo,
              })
            }
          >
            <Printer className="text-ink-soft" aria-hidden="true" />
            {t("app.certs.downloadPrint")}
          </MenuItem>
        )}
        {panel.canManage && (
          <>
            <MenuSeparator />
            <MenuItem onSelect={() => panel.open("edit", certificate)}>
              <Pencil className="text-ink-soft" aria-hidden="true" />
              {t("common.edit")}
            </MenuItem>
            <MenuItem onSelect={() => panel.open("delete", certificate)} className="text-danger">
              <Trash2 aria-hidden="true" />
              {t("common.delete")}
            </MenuItem>
          </>
        )}
      </MenuContent>
    </Menu>
  );
}

/**
 * The thumbnail and name of a row as one button that opens the preview panel. The number and
 * template line come in as `children`, so the row keeps its server-rendered text.
 */
export function CertificatePreviewTrigger({
  certificate,
  thumbnail,
  children,
}: {
  certificate: CertificateView;
  thumbnail: string | null;
  children: React.ReactNode;
}) {
  const { t } = useLanguage();
  const panel = useCertificatePanel();
  return (
    <button
      type="button"
      onClick={() => panel.open("preview", certificate)}
      aria-label={t("app.certs.previewOf", { name: certificate.name })}
      className="group flex w-full max-w-full min-w-0 flex-1 items-center gap-3 rounded-lg text-left sm:gap-4"
    >
      <span className="hidden h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-[4px] bg-surface p-0.5 sm:flex">
        {thumbnail ? (
          <Image
            src={thumbnail}
            alt=""
            width={0}
            height={0}
            sizes="64px"
            unoptimized
            className="h-auto max-h-full w-auto max-w-full rounded-[2px] border border-line bg-paper object-contain shadow-sm transition-colors group-hover:border-brand"
          />
        ) : (
          <FileImage className="size-4 text-ink-soft" aria-hidden="true" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-ink group-hover:text-brand-strong">
          {certificate.name}
        </span>
        <span className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-ink-soft">
          {children}
        </span>
      </span>
    </button>
  );
}

/** One-click button on a certificate row to copy its public verification URL. */
export function QuickCopyLinkButton({ certificate }: { certificate: CertificateView }) {
  const { t } = useLanguage();
  const panel = useCertificatePanel();
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      onClick={async () => {
        await panel.copyLink(certificate);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      aria-label={t("app.certs.copyLinkFor", { number: certificate.certificateNo })}
      title={t("app.certs.copyLink")}
      className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-surface hover:text-ink"
    >
      {copied ? (
        <Check className="size-4 text-verified" aria-hidden="true" />
      ) : (
        <Link2 className="size-4" aria-hidden="true" />
      )}
    </button>
  );
}
