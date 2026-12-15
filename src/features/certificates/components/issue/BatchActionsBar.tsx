"use client";

import type { Route } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ChevronDown,
  FileSpreadsheet,
  FolderArchive,
  FolderPen,
  Loader2,
  MoreHorizontal,
  Printer,
  RefreshCw,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/app/Menu";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { exportCertificatesExcel, runCertificatesZipDownload } from "../../export-excel-client";
import { BatchRenameDialog } from "../list/BatchRenameDialog";
import { BulkDeleteCertificatesDialog } from "../list/BulkDeleteCertificatesDialog";
import { BulkRerenderDialog } from "../list/BulkRerenderDialog";
import { useCertificatePanel } from "../list/CertificatePanelProvider";

interface BatchActionsBarProps {
  organizationSlug: string;
  certificateIds: string[];
  label: string;
  currentName: string | null;
  canManage: boolean;
  hiddenCount: number;
  issueAgainHref: Route | null;
  viewAllHref: Route | null;
}

/**
 * Responsive action bar inside an expanded batch in `IssueHistory`: primary quick buttons
 * (`Unduh cetak`, `Unduh ZIP`, `Lihat semua`) plus a clean `Lainnya` menu for Excel export,
 * batch rename, re-render, and batch delete across 360px–1280px+ viewports.
 */
export function BatchActionsBar({
  organizationSlug,
  certificateIds,
  label,
  currentName,
  canManage,
  hiddenCount,
  issueAgainHref,
  viewAllHref,
}: BatchActionsBarProps) {
  const { t } = useLanguage();
  const panel = useCertificatePanel();
  const [exporting, setExporting] = useState(false);
  const [zipProgress, setZipProgress] = useState<{ done: number; total: number } | null>(null);
  const [renameOpen, setRenameOpen] = useState(false);
  const [rerenderOpen, setRerenderOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [remainingDeleteIds, setRemainingDeleteIds] = useState<string[]>(certificateIds);

  async function handleExportExcel() {
    if (exporting || certificateIds.length === 0) return;
    setExporting(true);
    try {
      await exportCertificatesExcel(organizationSlug, certificateIds, label, t);
    } finally {
      setExporting(false);
    }
  }

  async function handleDownloadZip() {
    if (zipProgress || certificateIds.length === 0) return;
    setZipProgress({ done: 0, total: certificateIds.length });
    try {
      await runCertificatesZipDownload(certificateIds, label, t, (done, tot) =>
        setZipProgress({ done, total: tot }),
      );
    } finally {
      setZipProgress(null);
    }
  }

  return (
    <div className="flex flex-col gap-2 border-t border-line px-4 py-3 text-sm sm:flex-row sm:flex-wrap sm:items-center sm:px-5 sm:pl-24">
      {hiddenCount > 0 && (
        <span className="text-xs text-ink-soft sm:mr-2">
          {t("app.issue.history.hidden", { count: hiddenCount })}
        </span>
      )}

      <div className="flex w-full flex-wrap items-center gap-2 [&>*]:flex-1 sm:flex-1 sm:w-auto sm:[&>*]:flex-none">
        {panel.canManage && (
          <button
            type="button"
            onClick={() => panel.openPrint({ certificateIds, label })}
            className={buttonStyles({
              variant: "secondary",
              size: "sm",
              className: "whitespace-nowrap",
            })}
          >
            <Printer aria-hidden="true" />
            {t("app.issue.history.print", { count: certificateIds.length })}
          </button>
        )}

        <button
          type="button"
          onClick={() => void handleDownloadZip()}
          disabled={Boolean(zipProgress)}
          className={buttonStyles({
            variant: "secondary",
            size: "sm",
            className: "whitespace-nowrap",
          })}
        >
          {zipProgress ? (
            <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <FolderArchive aria-hidden="true" />
          )}
          {zipProgress
            ? t("app.certs.zip.progress", { done: zipProgress.done, total: zipProgress.total })
            : t("app.batch.zip")}
        </button>

        {viewAllHref && (
          <Link
            href={viewAllHref}
            className={buttonStyles({
              variant: "ghost",
              size: "sm",
              className: "whitespace-nowrap",
            })}
          >
            {t("app.issue.history.viewAll")}
            <ArrowRight aria-hidden="true" />
          </Link>
        )}

        <Menu>
          <MenuTrigger asChild>
            <button
              type="button"
              className={buttonStyles({
                variant: "secondary",
                size: "sm",
                className: "whitespace-nowrap sm:ml-auto",
              })}
            >
              <MoreHorizontal aria-hidden="true" />
              <span>{t("app.actions.more")}</span>
              <ChevronDown className="size-3.5 opacity-70" aria-hidden="true" />
            </button>
          </MenuTrigger>
          <MenuContent align="end">
            <MenuItem disabled={exporting} onSelect={() => void handleExportExcel()}>
              <FileSpreadsheet aria-hidden="true" />
              {t("app.certs.export.excel")}
            </MenuItem>
            {issueAgainHref && (
              <MenuItem asChild>
                <Link href={issueAgainHref}>
                  <RotateCcw aria-hidden="true" />
                  {t("app.issue.history.again")}
                </Link>
              </MenuItem>
            )}
            {canManage && (
              <>
                <MenuSeparator />
                <MenuItem onSelect={() => setRenameOpen(true)}>
                  <FolderPen aria-hidden="true" />
                  {t(currentName ? "app.batch.renameAction" : "app.batch.nameAction")}
                </MenuItem>
                <MenuItem onSelect={() => setRerenderOpen(true)}>
                  <RefreshCw aria-hidden="true" />
                  {t("app.batch.rerender")}
                </MenuItem>
                <MenuSeparator />
                <MenuItem
                  onSelect={() => {
                    setRemainingDeleteIds(certificateIds);
                    setDeleteOpen(true);
                  }}
                  className="text-danger data-[highlighted]:bg-danger/10 data-[highlighted]:text-danger"
                >
                  <Trash2 aria-hidden="true" />
                  {t("app.batch.delete")}
                </MenuItem>
              </>
            )}
          </MenuContent>
        </Menu>
      </div>

      {renameOpen && (
        <BatchRenameDialog
          key={`${currentName ?? ""}-${certificateIds.length}`}
          open={renameOpen}
          onOpenChange={setRenameOpen}
          organizationSlug={organizationSlug}
          certificateIds={certificateIds}
          initialName={currentName}
        />
      )}
      {rerenderOpen && (
        <BulkRerenderDialog
          key={`rerender-${certificateIds.length}`}
          open={rerenderOpen}
          onOpenChange={setRerenderOpen}
          certificateIds={certificateIds}
        />
      )}
      {deleteOpen && (
        <BulkDeleteCertificatesDialog
          key={`del-batch-${remainingDeleteIds.join(",")}`}
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          certificateIds={remainingDeleteIds}
          organizationSlug={organizationSlug}
          defaultCleanupOrphans
          onAllDeleted={() => setDeleteOpen(false)}
          onPartialDeleted={(failedIds) => setRemainingDeleteIds(failedIds)}
        />
      )}
    </div>
  );
}
