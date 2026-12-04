"use client";

import { Printer, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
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
  /** Every certificate matching the search and filters (all pages), when not too many. */
  allIds: string[] | null;
  total: number;
}

/**
 * Above the list: tick the whole page, or every match of the search and filters across pages,
 * then download one print PDF of the ticked certificates (ordered by certificate number).
 */
export function CertificateSelectionBar({ pageIds, allIds, total }: CertificateSelectionBarProps) {
  const { t } = useLanguage();
  const panel = useCertificatePanel();
  const pageBox = useRef<HTMLInputElement>(null);
  const onPage = pageIds.filter((id) => panel.selected.has(id)).length;
  const allPage = pageIds.length > 0 && onPage === pageIds.length;
  const count = panel.selected.size;

  useEffect(() => {
    if (pageBox.current) pageBox.current.indeterminate = onPage > 0 && !allPage;
  }, [onPage, allPage]);

  if (!panel.canManage) return null;
  const canSelectAll = allIds !== null && allIds.length > count;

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
              onClick={() => panel.select(allIds, true)}
              className="font-semibold text-brand hover:underline"
            >
              {t("app.certs.select.all", { count: allIds.length })}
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
      {count === 0 && allIds === null && total > pageIds.length && (
        <span className="text-ink-soft">{t("app.certs.select.tooMany")}</span>
      )}
    </div>
  );
}
