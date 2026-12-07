"use client";

import { Loader2, Printer, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import { listMatchingCertificateIds } from "../../actions";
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

interface CertificateSelectionBarProps {
  /** Certificates on this page, top to bottom. */
  pageIds: string[];
  /** Every certificate matching the search and filters across all pages. */
  total: number;
  organizationSlug: string;
  filters: { q: string; template: string; status: "valid" | "expired" | "" };
}

/**
 * Above the list: tick the whole page, or every match of the search and filters across pages,
 * then download one print PDF of the ticked certificates (ordered by certificate number).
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
  const onPage = pageIds.filter((id) => panel.selected.has(id)).length;
  const allPage = pageIds.length > 0 && onPage === pageIds.length;
  const count = panel.selected.size;

  useEffect(() => {
    if (pageBox.current) pageBox.current.indeterminate = onPage > 0 && !allPage;
  }, [onPage, allPage]);

  if (!panel.canManage) return null;
  const canSelectAll = total > count;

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

  return (
    <div
      role="group"
      aria-label={t("app.certs.select.label")}
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-5 py-2.5 text-sm",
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
              className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline disabled:opacity-60"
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
          <div className="ml-auto flex items-center gap-2">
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
              onClick={() =>
                panel.openPrint({ certificateIds: [...panel.selected], label: `pilihan-${count}` })
              }
              className={buttonStyles({ size: "sm" })}
            >
              <Printer aria-hidden="true" />
              {t("app.certs.select.print")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
