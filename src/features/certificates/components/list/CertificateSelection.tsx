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
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/app/Menu";
import { SelectionBar } from "@/components/app/SelectionBar";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { listMatchingCertificateIds } from "../../actions/bulk";
import { exportCertificatesExcel, runCertificatesZipDownload } from "../../export-excel-client";
import { BatchRenameDialog } from "./BatchRenameDialog";
import { BulkDeleteCertificatesDialog } from "./BulkDeleteCertificatesDialog";
import { BulkRenewRetentionDialog } from "./BulkRenewRetentionDialog";
import { BulkRerenderDialog } from "./BulkRerenderDialog";
import { BulkSendEmailDialog } from "./BulkSendEmailDialog";
import { useCertificatePanel } from "./CertificatePanelProvider";

const box = "size-4 shrink-0 cursor-pointer accent-brand";

/** The tick box of one row (owners and managers only: the selection is for the print version). */
export function CertificateCheckbox({ id, number }: { id: string; number: string }) {
  const { t } = useLanguage();
  const panel = useCertificatePanel();
  if (!panel.canManage) return null;
  return (
    <input
      type="checkbox"
      checked={panel.selected.has(id)}
      onChange={() => panel.toggle(id)}
      aria-label={t("app.certs.select.one", { number })}
      className={box}
    />
  );
}

/** Ticks or unticks every certificate inside one displayed batch group (owners and managers only). */
export function GroupSelectCheckbox({ ids, label }: { ids: string[]; label: string }) {
  const panel = useCertificatePanel();
  const ref = useRef<HTMLInputElement>(null);
  const picked = ids.filter((id) => panel.selected.has(id)).length;
  const all = ids.length > 0 && picked === ids.length;

  useEffect(() => {
    if (ref.current) ref.current.indeterminate = picked > 0 && !all;
  }, [picked, all]);

  if (!panel.canManage) return null;
  return (
    <input
      ref={ref}
      type="checkbox"
      checked={all}
      onChange={() => panel.select(ids, !all)}
      aria-label={label}
      className={box}
    />
  );
}

interface CertificateSelectionBarProps {
  /** Certificates on this page, top to bottom. */
  pageIds: string[];
  /** Every certificate matching the search and filters across all pages. */
  total: number;
  organizationSlug: string;
  filters: {
    q: string;
    template: string;
    status: "valid" | "expired" | "";
    retention?: "active" | "expiring_soon" | "grace_period" | "archived" | "";
    batch: string;
  };
}

/**
 * Responsive selection toolbar across mobile (360–412px), tablet (768–1024px), and desktop (1280px+):
 * primary Print/Export action stays visible, quick ZIP/Email appear on xl+, and secondary bulk
 * actions live inside a compact `Lainnya` menu.
 */
export function CertificateSelectionBar({
  pageIds,
  total,
  organizationSlug,
  filters,
}: CertificateSelectionBarProps) {
  const { t } = useLanguage();
  const panel = useCertificatePanel();
  const pageBox = useRef<HTMLInputElement>(null);
  const [loadingAll, setLoadingAll] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [zipProgress, setZipProgress] = useState<{ done: number; total: number } | null>(null);
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [rerenderOpen, setRerenderOpen] = useState(false);
  const [renewOpen, setRenewOpen] = useState(false);
  const onPage = pageIds.filter((id) => panel.selected.has(id)).length;
  const allPage = pageIds.length > 0 && onPage === pageIds.length;
  const count = panel.selected.size;

  useEffect(() => {
    if (pageBox.current) pageBox.current.indeterminate = onPage > 0 && !allPage;
  }, [onPage, allPage]);

  if (!panel.canManage) return null;
  const canSelectAll = total > count;
  const selectedIds = [...panel.selected];

  async function selectAllMatches() {
    if (loadingAll) return;
    setLoadingAll(true);
    try {
      const result = await listMatchingCertificateIds(organizationSlug, filters);
      if (!result.ok) {
        toast.error(t("app.print.failed"));
        return;
      }
      panel.select(result.ids, true);
    } catch (error) {
      console.error("[print] Failed to load all matching certificate ids:", error);
      toast.error(t("app.print.failed"));
    } finally {
      setLoadingAll(false);
    }
  }

  const selectionLabel =
    filters.batch && filters.batch !== "__none__" ? filters.batch : `pilihan-${count}`;

  async function handleExportExcel() {
    if (exporting || selectedIds.length === 0) return;
    setExporting(true);
    try {
      await exportCertificatesExcel(organizationSlug, selectedIds, selectionLabel, t);
    } finally {
      setExporting(false);
    }
  }

  async function handleDownloadZip() {
    if (zipProgress || selectedIds.length === 0) return;
    setZipProgress({ done: 0, total: selectedIds.length });
    try {
      await runCertificatesZipDownload(selectedIds, selectionLabel, t, (done, tot) =>
        setZipProgress({ done, total: tot }),
      );
    } finally {
      setZipProgress(null);
    }
  }

  return (
    <>
      <SelectionBar
        label={t("app.certs.select.label")}
        selectedCount={count}
        selectControl={
          <label className="flex cursor-pointer items-center gap-2.5 whitespace-nowrap text-ink">
            <input
              ref={pageBox}
              type="checkbox"
              checked={allPage}
              onChange={() => panel.select(pageIds, !allPage)}
              className={box}
            />
            {t("app.certs.select.page")}
          </label>
        }
        meta={
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-brand-strong">
              <span aria-live="polite">{t("app.certs.select.count", { count })}</span>
              <button
                type="button"
                onClick={panel.clearSelection}
                aria-label={t("app.certs.select.clear")}
                title={t("app.certs.select.clear")}
                className="rounded-full p-0.5 text-brand-strong/80 hover:bg-brand/15 hover:text-brand-strong"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </span>
            {canSelectAll && (
              <button
                type="button"
                disabled={loadingAll}
                onClick={() => void selectAllMatches()}
                className="inline-flex items-center gap-1.5 whitespace-nowrap text-left text-xs font-semibold text-brand hover:underline disabled:opacity-60"
              >
                {loadingAll && (
                  <Loader2
                    className="size-3.5 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                )}
                {t("app.certs.select.all", { count: total })}
              </button>
            )}
          </div>
        }
        actions={
          <>
            <button
              type="button"
              onClick={() =>
                panel.openPrint({
                  certificateIds: selectedIds,
                  label: selectionLabel,
                  defaultMode: "full",
                })
              }
              className={buttonStyles({ size: "sm", className: "whitespace-nowrap" })}
            >
              <Printer aria-hidden="true" />
              {t("app.certs.select.print")}
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadZip()}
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
              {zipProgress
                ? t("app.certs.zip.progress", { done: zipProgress.done, total: zipProgress.total })
                : t("app.certs.zip.button")}
            </button>
            <button
              type="button"
              onClick={() => setEmailOpen(true)}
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
                  onSelect={() => void handleDownloadZip()}
                  className="xl:hidden"
                >
                  <FolderArchive aria-hidden="true" />
                  {zipProgress
                    ? t("app.certs.zip.progress", {
                        done: zipProgress.done,
                        total: zipProgress.total,
                      })
                    : t("app.certs.zip.button")}
                </MenuItem>
                <MenuItem onSelect={() => setEmailOpen(true)} className="xl:hidden">
                  <Mail aria-hidden="true" />
                  {t("app.certs.bulkEmail.button")}
                </MenuItem>
                <MenuItem disabled={exporting} onSelect={() => void handleExportExcel()}>
                  <FileSpreadsheet aria-hidden="true" />
                  {t("app.certs.export.excel")}
                </MenuItem>
                <MenuSeparator />
                <MenuItem onSelect={() => setRenameOpen(true)}>
                  <FolderPen aria-hidden="true" />
                  {t("app.batch.groupSelected")}
                </MenuItem>
                <MenuItem onSelect={() => setRerenderOpen(true)}>
                  <RefreshCw aria-hidden="true" />
                  {t("app.certs.bulkRerender.button")}
                </MenuItem>
                <MenuItem onSelect={() => setRenewOpen(true)}>
                  <CalendarPlus aria-hidden="true" />
                  {t("app.certs.retention.renewButton")}
                </MenuItem>
                <MenuSeparator />
                <MenuItem
                  onSelect={() => setDeleteOpen(true)}
                  className="text-danger data-[highlighted]:bg-danger/10 data-[highlighted]:text-danger"
                >
                  <Trash2 aria-hidden="true" />
                  {t("app.certs.select.delete")}
                </MenuItem>
              </MenuContent>
            </Menu>
          </>
        }
      />

      {count > 0 && (
        <>
          {renameOpen && (
            <BatchRenameDialog
              key={`sel-${selectedIds.length}-${filters.batch}`}
              open={renameOpen}
              onOpenChange={setRenameOpen}
              organizationSlug={organizationSlug}
              certificateIds={selectedIds}
              initialName={filters.batch && filters.batch !== "__none__" ? filters.batch : ""}
              onSuccess={panel.clearSelection}
            />
          )}
          {deleteOpen && (
            <BulkDeleteCertificatesDialog
              key={`del-${selectedIds.join(",")}`}
              open={deleteOpen}
              onOpenChange={setDeleteOpen}
              certificateIds={selectedIds}
              organizationSlug={organizationSlug}
              onAllDeleted={panel.clearSelection}
              onPartialDeleted={(failedIds) => {
                panel.clearSelection();
                panel.select(failedIds, true);
              }}
            />
          )}
          {rerenderOpen && (
            <BulkRerenderDialog
              key={`rerender-${selectedIds.join(",")}`}
              open={rerenderOpen}
              onOpenChange={setRerenderOpen}
              certificateIds={selectedIds}
              onCompleted={panel.clearSelection}
            />
          )}
          {emailOpen && (
            <BulkSendEmailDialog
              key={`mail-${selectedIds.join(",")}`}
              open={emailOpen}
              onOpenChange={setEmailOpen}
              organizationSlug={organizationSlug}
              certificateIds={selectedIds}
              onCompleted={panel.clearSelection}
            />
          )}
          {renewOpen && (
            <BulkRenewRetentionDialog
              key={`renew-${selectedIds.join(",")}`}
              open={renewOpen}
              onOpenChange={setRenewOpen}
              organizationSlug={organizationSlug}
              certificateIds={selectedIds}
              onCompleted={panel.clearSelection}
            />
          )}
        </>
      )}
    </>
  );
}
