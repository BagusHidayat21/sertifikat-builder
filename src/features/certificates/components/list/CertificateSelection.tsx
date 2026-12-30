"use client";

import { Loader2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SelectionBar } from "@/components/app/SelectionBar";
import { useSelectAllMatches } from "@/components/app/useSelectAllMatches";
import { useLanguage } from "@/contexts/language";
import { listMatchingCertificateIds } from "../../actions/bulk";
import { useCertificateBatchExport } from "../../hooks/useCertificateBatchExport";
import { useCertificatePanel } from "./CertificatePanelProvider";
import { CertificateSelectionActions } from "./CertificateSelectionActions";
import { CertificateSelectionDialogs } from "./CertificateSelectionDialogs";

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

/** Select-all checkbox for the current page (sits directly in the table header or card toolbar). */
export function CertificatePageCheckbox({
  pageIds,
  label,
}: {
  pageIds: string[];
  label?: string;
}) {
  const { t } = useLanguage();
  const panel = useCertificatePanel();
  const ref = useRef<HTMLInputElement>(null);
  const onPage = pageIds.filter((id) => panel.selected.has(id)).length;
  const allPage = pageIds.length > 0 && onPage === pageIds.length;

  useEffect(() => {
    if (ref.current) ref.current.indeterminate = onPage > 0 && !allPage;
  }, [onPage, allPage]);

  if (!panel.canManage || pageIds.length === 0) return null;

  const input = (
    <input
      ref={ref}
      type="checkbox"
      checked={allPage}
      onChange={() => panel.select(pageIds, !allPage)}
      aria-label={label ?? t("app.certs.select.page")}
      className={box}
    />
  );

  if (!label) return input;
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-ink-soft hover:text-ink">
      {input}
      <span>{label}</span>
    </label>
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
    email?: "sent" | "unsent" | "";
    dateFrom?: string;
    dateTo?: string;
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
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [rerenderOpen, setRerenderOpen] = useState(false);
  const [renewOpen, setRenewOpen] = useState(false);
  const onPage = pageIds.filter((id) => panel.selected.has(id)).length;
  const allPage = pageIds.length > 0 && onPage === pageIds.length;
  const count = panel.selected.size;
  const selectedIds = [...panel.selected];
  const selectionLabel =
    filters.batch && filters.batch !== "__none__" ? filters.batch : `pilihan-${count}`;
  const { exporting, zipProgress, handleExportExcel, handleDownloadZip } =
    useCertificateBatchExport({
      organizationSlug,
      certificateIds: selectedIds,
      label: selectionLabel,
    });
  const { loadingAll, selectAllMatches } = useSelectAllMatches({
    fetchIds: () => listMatchingCertificateIds(organizationSlug, filters),
    onSelect: (ids) => panel.select(ids, true),
    errorMessage: t("app.print.failed"),
    logContext: "[print] Failed to load all matching certificate ids:",
  });

  useEffect(() => {
    if (pageBox.current) pageBox.current.indeterminate = onPage > 0 && !allPage;
  }, [onPage, allPage]);

  if (!panel.canManage || count === 0) return null;
  const canSelectAll = total > count;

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
                className="inline-flex items-center gap-1.5 text-left text-xs font-semibold text-brand hover:underline disabled:opacity-60"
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
          <CertificateSelectionActions
            exporting={exporting}
            zipProgress={zipProgress}
            onPrint={() =>
              panel.openPrint({
                certificateIds: selectedIds,
                label: selectionLabel,
                defaultMode: "full",
              })
            }
            onDownloadZip={() => void handleDownloadZip()}
            onExportExcel={() => void handleExportExcel()}
            onOpenEmail={() => setEmailOpen(true)}
            onOpenRename={() => setRenameOpen(true)}
            onOpenRerender={() => setRerenderOpen(true)}
            onOpenRenew={() => setRenewOpen(true)}
            onOpenDelete={() => setDeleteOpen(true)}
          />
        }
      />

      <CertificateSelectionDialogs
        organizationSlug={organizationSlug}
        selectedIds={selectedIds}
        batchFilter={filters.batch}
        renameOpen={renameOpen}
        setRenameOpen={setRenameOpen}
        deleteOpen={deleteOpen}
        setDeleteOpen={setDeleteOpen}
        emailOpen={emailOpen}
        setEmailOpen={setEmailOpen}
        rerenderOpen={rerenderOpen}
        setRerenderOpen={setRerenderOpen}
        renewOpen={renewOpen}
        setRenewOpen={setRenewOpen}
        onClearSelection={panel.clearSelection}
        onSelectIds={panel.select}
      />
    </>
  );
}
