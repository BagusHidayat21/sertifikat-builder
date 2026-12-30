"use client";

import { Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useViewMode, ViewModeToggle } from "@/components/app/ViewModeToggle";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { CLIENT_SEARCH_DEBOUNCE_MS, useDebounce } from "@/hooks/useDebounce";
import { MyCertificatesItems } from "./MyCertificatesItems";
import { cn } from "@/lib/utils";

export interface MyCertificateItem {
  id: string;
  certificateNo: string;
  title: string;
  recipientName: string;
  tenantName: string | null;
  templateName: string | null;
  expired: boolean;
  issuedLabel: string | null;
  expiryLabel: string | null;
  thumbUrl: string | null;
  pdfHref: string | null;
  verifyPath: string;
  verifyUrl: string;
}

type StatusFilter = "all" | "valid" | "expired";

interface MyCertificatesListProps {
  items: MyCertificateItem[];
}

/**
 * Interactive recipient portal list: live search, status filter pills, summary counts,
 * certificate cards, PDF download, and one-click verify link copy.
 */
export function MyCertificatesList({ items }: MyCertificatesListProps) {
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, CLIENT_SEARCH_DEBOUNCE_MS);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [viewMode, setViewMode] = useViewMode("my-certificates", "card");
  const { isCopied, copy } = useCopyToClipboard(2000);

  const counts = useMemo(() => {
    let valid = 0;
    let expired = 0;
    for (const item of items) {
      if (item.expired) expired += 1;
      else valid += 1;
    }
    return { total: items.length, valid, expired };
  }, [items]);

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (status === "valid" && item.expired) return false;
      if (status === "expired" && !item.expired) return false;
      if (!q) return true;
      return [
        item.title,
        item.certificateNo,
        item.tenantName,
        item.templateName,
        item.recipientName,
      ]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q));
    });
  }, [items, debouncedQuery, status]);

  async function handleCopyLink(item: MyCertificateItem) {
    if (await copy(item.verifyUrl, item.id)) {
      toast.success(t("app.myCerts.linkCopied"));
    } else {
      toast.error(t("app.myCerts.copyFailed"));
    }
  }

  function resetFilters() {
    setQuery("");
    setStatus("all");
  }

  const filterOptions: Array<{ key: StatusFilter; label: string; count: number }> = [
    { key: "all", label: t("app.myCerts.filterAll"), count: counts.total },
    { key: "valid", label: t("app.myCerts.filterValid"), count: counts.valid },
    { key: "expired", label: t("app.myCerts.filterExpired"), count: counts.expired },
  ];

  return (
    <div className="space-y-5">
      {/* Summary bar */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-line bg-paper px-4 py-3">
          <p className="text-xs font-medium text-ink-soft">{t("app.myCerts.summaryTotal")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-ink">{counts.total}</p>
        </div>
        <div className="rounded-xl border border-line bg-paper px-4 py-3">
          <p className="text-xs font-medium text-ink-soft">{t("app.myCerts.summaryValid")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-verified">{counts.valid}</p>
        </div>
        <div className="rounded-xl border border-line bg-paper px-4 py-3">
          <p className="text-xs font-medium text-ink-soft">{t("app.myCerts.summaryExpired")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-danger">{counts.expired}</p>
        </div>
      </div>

      {/* Search + filter toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("app.myCerts.searchPlaceholder")}
            aria-label={t("app.myCerts.searchLabel")}
            className="h-10 w-full rounded-xl border border-line bg-paper pl-9 pr-9 text-sm text-ink placeholder:text-ink-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={t("app.myCerts.clearSearch")}
              className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-ink-soft transition-colors hover:bg-surface hover:text-ink"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label={t("app.myCerts.filterAll")}
          >
            {filterOptions.map((opt) => {
              const active = status === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatus(opt.key)}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
                    active
                      ? "border-brand-strong bg-brand-strong text-on-brand"
                      : "border-line bg-paper text-ink-soft hover:bg-surface hover:text-ink",
                  )}
                >
                  <span>{opt.label}</span>
                  <span
                    className={cn(
                      "tabular-nums",
                      active ? "text-on-brand/85" : "text-ink-soft/80",
                    )}
                  >
                    {opt.count}
                  </span>
                </button>
              );
            })}
          </div>
          <ViewModeToggle mode={viewMode} onChange={setViewMode} />
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-line bg-paper px-6 py-10 text-center">
          <p className="text-sm font-semibold text-ink">{t("app.myCerts.noMatchesTitle")}</p>
          <p className="mx-auto mt-1 max-w-[44ch] text-sm text-ink-soft">
            {t("app.myCerts.noMatchesLead")}
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className={buttonStyles({ variant: "secondary", size: "sm", className: "mt-4" })}
          >
            {t("app.myCerts.resetFilters")}
          </button>
        </section>
      ) : (
        <MyCertificatesItems
          items={filtered}
          mode={viewMode}
          isCopied={isCopied}
          onCopy={(item) => void handleCopyLink(item)}
        />
      )}
    </div>
  );
}
