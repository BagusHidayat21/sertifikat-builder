"use client";

import {
  FileSpreadsheet,
  FolderArchive,
  FolderPen,
  Loader2,
  Mail,
  Printer,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import { fetchCertificatesForBulkAction, listMatchingCertificateIds } from "../../actions";
import { downloadCertificatesZip } from "../../download-zip";
import { buildCertificateExportRows, certificateExportFileName } from "../../export-rows";
import { BatchRenameDialog } from "./BatchRenameDialog";
import { BulkDeleteCertificatesDialog } from "./BulkDeleteCertificatesDialog";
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
  filters: { q: string; template: string; status: "valid" | "expired" | ""; batch: string };
}

/**
 * Above the list: tick the whole page, or every match of the search and filters across pages,
 * then assign a batch/group name or download one print PDF of the ticked certificates.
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
      const res = await fetchCertificatesForBulkAction(organizationSlug, selectedIds);
      if (!res.ok || res.rows.length === 0) {
        toast.error(t("app.certs.export.failed"));
        return;
      }
      const XLSX = await import("xlsx");
      const todayIso = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(
        new Date(),
      );
      const data = buildCertificateExportRows(res.rows, res.origin, todayIso, {
        certificateNo: t("app.certs.export.col.number"),
        name: t("app.certs.export.col.name"),
        email: t("app.certs.export.col.email"),
        template: t("app.certs.export.col.template"),
        batch: t("app.certs.export.col.batch"),
        issueDate: t("app.certs.export.col.issueDate"),
        expiredDate: t("app.certs.export.col.expiredDate"),
        status: t("app.certs.export.col.status"),
        verifyUrl: t("app.certs.export.col.verifyUrl"),
        valid: t("app.recent.valid"),
        expired: t("app.recent.expired"),
        noExpiry: t("app.certs.noExpiry"),
      });
      const sheet = XLSX.utils.json_to_sheet(data);
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, "Sertifikat");
      XLSX.writeFile(book, certificateExportFileName(selectionLabel));
      toast.success(t("app.certs.export.done", { count: data.length }));
    } catch {
      toast.error(t("app.certs.export.failed"));
    } finally {
      setExporting(false);
    }
  }

  async function handleDownloadZip() {
    if (zipProgress || selectedIds.length === 0) return;
    setZipProgress({ done: 0, total: selectedIds.length });
    try {
      const res = await downloadCertificatesZip(selectedIds, selectionLabel, {
        onProgress: (done, total) => setZipProgress({ done, total }),
      });
      if (res.downloaded === 0) {
        toast.error(t("app.certs.zip.failed"));
      } else if (res.failed > 0) {
        toast.warning(
          t("app.certs.zip.partial", { downloaded: res.downloaded, failed: res.failed }),
        );
      } else {
        toast.success(t("app.certs.zip.done", { count: res.downloaded }));
      }
    } catch {
      toast.error(t("app.certs.zip.failed"));
    } finally {
      setZipProgress(null);
    }
  }

  return (
    <div
      role="group"
      aria-label={t("app.certs.select.label")}
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-2.5 text-sm sm:px-5",
        count > 0 && "bg-brand/5",
      )}
    >
      <label className="flex cursor-pointer items-center gap-2.5 text-ink">
        <input
          ref={pageBox}
          type="checkbox"
          checked={allPage}
          onChange={() => panel.select(pageIds, !allPage)}
          className={box}
        />
        {t("app.certs.select.page")}
      </label>
      {count > 0 && (
        <>
          <span className="font-semibold text-ink" aria-live="polite">
            {t("app.certs.select.count", { count })}
          </span>
          {canSelectAll && (
            <button
              type="button"
              disabled={loadingAll}
              onClick={() => void selectAllMatches()}
              className="inline-flex items-center gap-1.5 text-left font-semibold text-brand hover:underline disabled:opacity-60"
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
          <div className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto">
            <button
              type="button"
              onClick={panel.clearSelection}
              className={buttonStyles({ variant: "ghost", size: "sm" })}
            >
              <X aria-hidden="true" />
              {t("app.certs.select.clear")}
            </button>
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className={buttonStyles({
                variant: "secondary",
                size: "sm",
                className: "text-danger hover:bg-danger/10",
              })}
            >
              <Trash2 aria-hidden="true" />
              {t("app.certs.select.delete")}
            </button>
            <button
              type="button"
              onClick={() => void handleExportExcel()}
              disabled={exporting}
              className={buttonStyles({ variant: "secondary", size: "sm" })}
            >
              {exporting ? (
                <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
              ) : (
                <FileSpreadsheet aria-hidden="true" />
              )}
              {t("app.certs.export.excel")}
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadZip()}
              disabled={Boolean(zipProgress)}
              className={buttonStyles({ variant: "secondary", size: "sm" })}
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
              className={buttonStyles({ variant: "secondary", size: "sm" })}
            >
              <Mail aria-hidden="true" />
              {t("app.certs.bulkEmail.button")}
            </button>
            <button
              type="button"
              onClick={() => setRenameOpen(true)}
              className={buttonStyles({ variant: "secondary", size: "sm" })}
            >
              <FolderPen aria-hidden="true" />
              {t("app.batch.groupSelected")}
            </button>
            <button
              type="button"
              onClick={() => setRerenderOpen(true)}
              className={buttonStyles({ variant: "secondary", size: "sm" })}
            >
              <RefreshCw aria-hidden="true" />
              {t("app.certs.bulkRerender.button")}
            </button>
            <button
              type="button"
              onClick={() =>
                panel.openPrint({
                  certificateIds: selectedIds,
                  label:
                    filters.batch && filters.batch !== "__none__"
                      ? filters.batch
                      : `pilihan-${count}`,
                  defaultMode: "full",
                })
              }
              className={buttonStyles({ size: "sm" })}
            >
              <Printer aria-hidden="true" />
              {t("app.certs.select.print")}
            </button>
          </div>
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
        </>
      )}
    </div>
  );
}
