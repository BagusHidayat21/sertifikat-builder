"use client";

import { FileSpreadsheet, Loader2, Trash2, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { SelectionBar } from "@/components/app/SelectionBar";
import { useSelectAllMatches } from "@/components/app/useSelectAllMatches";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import {
  deleteRecipientsBulk,
  exportRecipients,
  listMatchingRecipientIds,
} from "../../actions/bulk";
import { downloadRecipientsWorkbook, useRecipientExportLabels } from "./ExportRecipientsButton";

interface RecipientSelectionValue {
  canDelete: boolean;
  selected: Set<string>;
  toggle: (id: string) => void;
  select: (ids: string[], checked: boolean) => void;
  clear: () => void;
}

const RecipientSelectionContext = createContext<RecipientSelectionValue | null>(null);

function useRecipientSelection(): RecipientSelectionValue {
  const ctx = useContext(RecipientSelectionContext);
  if (!ctx)
    throw new Error("RecipientSelection components must be inside RecipientSelectionProvider");
  return ctx;
}

export function RecipientSelectionProvider({
  canDelete,
  children,
}: {
  canDelete: boolean;
  children: React.ReactNode;
}) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set());

  const toggle = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const select = useCallback((ids: string[], checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (checked) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }, []);

  const clear = useCallback(() => setSelected(new Set()), []);

  return (
    <RecipientSelectionContext.Provider value={{ canDelete, selected, toggle, select, clear }}>
      {children}
    </RecipientSelectionContext.Provider>
  );
}

const box = "size-4 shrink-0 cursor-pointer accent-brand";

export function RecipientCheckbox({ id, name }: { id: string; name: string }) {
  const { t } = useLanguage();
  const ctx = useRecipientSelection();
  return (
    <input
      type="checkbox"
      checked={ctx.selected.has(id)}
      onChange={() => ctx.toggle(id)}
      aria-label={t("app.recipients.select.one", { name })}
      className={box}
    />
  );
}

export function RecipientPageCheckbox({
  pageIds,
  label,
}: {
  pageIds: string[];
  label?: string;
}) {
  const { t } = useLanguage();
  const ctx = useRecipientSelection();
  const ref = useRef<HTMLInputElement>(null);
  const onPage = pageIds.filter((id) => ctx.selected.has(id)).length;
  const allPage = pageIds.length > 0 && onPage === pageIds.length;

  useEffect(() => {
    if (ref.current) ref.current.indeterminate = onPage > 0 && !allPage;
  }, [onPage, allPage]);

  if (pageIds.length === 0) return null;

  const input = (
    <input
      ref={ref}
      type="checkbox"
      checked={allPage}
      onChange={() => ctx.select(pageIds, !allPage)}
      aria-label={label ?? t("app.recipients.select.page")}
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

export function RecipientSelectionBar({
  slug,
  q,
  pageIds,
  total,
}: {
  slug: string;
  q: string;
  pageIds: string[];
  total: number;
}) {
  const { t } = useLanguage();
  const ctx = useRecipientSelection();
  const exportLabels = useRecipientExportLabels();
  const pageBox = useRef<HTMLInputElement>(null);
  const [exporting, setExporting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const onPage = pageIds.filter((id) => ctx.selected.has(id)).length;
  const allPage = pageIds.length > 0 && onPage === pageIds.length;
  const count = ctx.selected.size;
  const { loadingAll, selectAllMatches } = useSelectAllMatches({
    fetchIds: () => listMatchingRecipientIds(slug, q),
    onSelect: (ids) => ctx.select(ids, true),
    errorMessage: t("app.recipients.select.loadFailed"),
  });

  useEffect(() => {
    if (pageBox.current) pageBox.current.indeterminate = onPage > 0 && !allPage;
  }, [onPage, allPage]);

  if (pageIds.length === 0 || count === 0) return null;

  const canSelectAll = total > count;
  const selectedIds = [...ctx.selected];

  async function handleExportSelected() {
    if (exporting || selectedIds.length === 0) return;
    setExporting(true);
    try {
      const res = await exportRecipients(slug, { ids: selectedIds });
      if (!res.ok || res.rows.length === 0) {
        toast.error(t("app.recipients.export.failed"));
        return;
      }
      await downloadRecipientsWorkbook(res.rows, slug, exportLabels, `pilihan-${res.rows.length}`);
      toast.success(t("app.recipients.export.done", { count: res.rows.length }));
    } catch {
      toast.error(t("app.recipients.export.failed"));
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <SelectionBar
        label={t("app.recipients.select.label")}
        selectedCount={count}
        selectControl={
          <label className="flex cursor-pointer items-center gap-2.5 whitespace-nowrap text-ink">
            <input
              ref={pageBox}
              type="checkbox"
              checked={allPage}
              onChange={() => ctx.select(pageIds, !allPage)}
              className={box}
            />
            {t("app.recipients.select.page")}
          </label>
        }
        meta={
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-brand-strong">
              <span aria-live="polite">{t("app.recipients.select.count", { count })}</span>
              <button
                type="button"
                onClick={ctx.clear}
                aria-label={t("app.recipients.select.clear")}
                title={t("app.recipients.select.clear")}
                className="rounded-full p-0.5 text-brand-strong/80 hover:bg-brand/15 hover:text-brand-strong"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </span>
            {canSelectAll && (
              <button
                type="button"
                onClick={() => void selectAllMatches()}
                disabled={loadingAll}
                className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-brand-strong underline-offset-4 hover:underline disabled:opacity-60"
              >
                {loadingAll ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2
                      className="size-3.5 animate-spin motion-reduce:animate-none"
                      aria-hidden="true"
                    />
                    {t("app.recipients.select.loadingAll")}
                  </span>
                ) : (
                  t("app.recipients.select.all", { count: total })
                )}
              </button>
            )}
          </div>
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => void handleExportSelected()}
              disabled={exporting}
              aria-busy={exporting}
              className={buttonStyles({
                variant: "secondary",
                size: "sm",
                className: "whitespace-nowrap",
              })}
            >
              {exporting ? (
                <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
              ) : (
                <FileSpreadsheet aria-hidden="true" />
              )}
              {t("app.recipients.export.selected")}
            </button>
            {ctx.canDelete && (
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                className={buttonStyles({
                  variant: "secondary",
                  size: "sm",
                  className: "whitespace-nowrap text-danger hover:bg-danger/10",
                })}
              >
                <Trash2 aria-hidden="true" />
                {t("app.recipients.bulkDelete.action")}
              </button>
            )}
          </>
        }
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t("app.recipients.bulkDelete.title", { count })}
        body={t("app.recipients.bulkDelete.body", { count })}
        confirmLabel={t("common.delete")}
        tone="danger"
        onConfirm={async () => {
          const res = await deleteRecipientsBulk(slug, selectedIds);
          if (!res.ok) {
            toast.error(t("app.error.delete"));
            return false;
          }
          toast.success(t("app.recipients.bulkDelete.done", { count: res.deleted }));
          ctx.clear();
          return true;
        }}
      />
    </>
  );
}
