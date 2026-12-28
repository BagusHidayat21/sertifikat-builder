"use client";

import {
  CalendarPlus,
  ChevronDown,
  FileSpreadsheet,
  FolderArchive,
  FolderPen,
  Loader2,
  Mail,
  MoreHorizontal,
  Printer,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/app/Menu";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";

interface CertificateSelectionActionsProps {
  exporting: boolean;
  zipProgress: { done: number; total: number } | null;
  onPrint: () => void;
  onDownloadZip: () => void;
  onExportExcel: () => void;
  onOpenEmail: () => void;
  onOpenRename: () => void;
  onOpenRerender: () => void;
  onOpenRenew: () => void;
  onOpenDelete: () => void;
}

export function CertificateSelectionActions({
  exporting,
  zipProgress,
  onPrint,
  onDownloadZip,
  onExportExcel,
  onOpenEmail,
  onOpenRename,
  onOpenRerender,
  onOpenRenew,
  onOpenDelete,
}: CertificateSelectionActionsProps) {
  const { t } = useLanguage();
  const zipLabel = zipProgress
    ? t("app.certs.zip.progress", { done: zipProgress.done, total: zipProgress.total })
    : t("app.certs.zip.button");

  return (
    <>
      <button
        type="button"
        onClick={onPrint}
        className={buttonStyles({ size: "sm", className: "whitespace-nowrap" })}
      >
        <Printer aria-hidden="true" />
        {t("app.certs.select.print")}
      </button>
      <button
        type="button"
        onClick={onDownloadZip}
        disabled={Boolean(zipProgress)}
        className={buttonStyles({
          variant: "secondary",
          size: "sm",
          className: "hidden whitespace-nowrap xl:inline-flex",
        })}
      >
        {zipProgress ? (
          <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
        ) : (
          <FolderArchive aria-hidden="true" />
        )}
        {zipLabel}
      </button>
      <button
        type="button"
        onClick={onOpenEmail}
        className={buttonStyles({
          variant: "secondary",
          size: "sm",
          className: "hidden whitespace-nowrap xl:inline-flex",
        })}
      >
        <Mail aria-hidden="true" />
        {t("app.certs.bulkEmail.button")}
      </button>

      <Menu>
        <MenuTrigger asChild>
          <button
            type="button"
            className={buttonStyles({
              variant: "secondary",
              size: "sm",
              className: "whitespace-nowrap",
            })}
          >
            <MoreHorizontal aria-hidden="true" />
            <span>{t("app.actions.more")}</span>
            <ChevronDown className="size-3.5 opacity-70" aria-hidden="true" />
          </button>
        </MenuTrigger>
        <MenuContent align="end">
          <MenuItem
            disabled={Boolean(zipProgress)}
            onSelect={onDownloadZip}
            className="xl:hidden"
          >
            <FolderArchive aria-hidden="true" />
            {zipLabel}
          </MenuItem>
          <MenuItem onSelect={onOpenEmail} className="xl:hidden">
            <Mail aria-hidden="true" />
            {t("app.certs.bulkEmail.button")}
          </MenuItem>
          <MenuItem disabled={exporting} onSelect={onExportExcel}>
            <FileSpreadsheet aria-hidden="true" />
            {t("app.certs.export.excel")}
          </MenuItem>
          <MenuSeparator />
          <MenuItem onSelect={onOpenRename}>
            <FolderPen aria-hidden="true" />
            {t("app.batch.groupSelected")}
          </MenuItem>
          <MenuItem onSelect={onOpenRerender}>
            <RefreshCw aria-hidden="true" />
            {t("app.certs.bulkRerender.button")}
          </MenuItem>
          <MenuItem onSelect={onOpenRenew}>
            <CalendarPlus aria-hidden="true" />
            {t("app.certs.retention.renewButton")}
          </MenuItem>
          <MenuSeparator />
          <MenuItem
            onSelect={onOpenDelete}
            className="text-danger data-[highlighted]:bg-danger/10 data-[highlighted]:text-danger"
          >
            <Trash2 aria-hidden="true" />
            {t("app.certs.select.delete")}
          </MenuItem>
        </MenuContent>
      </Menu>
    </>
  );
}
