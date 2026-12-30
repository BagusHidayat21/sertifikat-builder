"use client";

import type { Route } from "next";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AppSheet } from "@/components/app/AppSheet";
import type { FilterOption } from "@/components/app/FilterCombobox";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { CLIENT_SEARCH_DEBOUNCE_MS, useDebounce } from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";
import type { CertificateListView, CertificateSort, CertificateStatus } from "../../server";
import {
  DateRangeFilterSection,
  EMPTY_DRAFT,
  type FilterDraftValues,
  presetRange,
  SegmentedPills,
} from "./filter-sheet-parts";

interface CertificateFilterSheetProps {
  organizationSlug: string;
  q: string;
  view: CertificateListView;
  perPageParam?: string;
  values: FilterDraftValues;
  activeCount: number;
  batchOptions: FilterOption[];
  templateOptions: FilterOption[];
  statusOptions: FilterOption[];
  retentionOptions: FilterOption[];
}

const fieldCls =
  "h-10 w-full min-w-0 max-w-full rounded-[10px] border border-line bg-paper px-3 text-sm text-ink transition-colors hover:border-ink/30 focus:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40";

/** Slide-over filter panel for certificates, keeping advanced filters friendly for everyday users. */
export function CertificateFilterSheet({
  organizationSlug,
  q,
  view,
  perPageParam,
  values,
  activeCount,
  batchOptions,
  templateOptions,
  statusOptions,
  retentionOptions,
}: CertificateFilterSheetProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<FilterDraftValues>(values);
  const [batchQuery, setBatchQuery] = useState("");
  const debouncedBatchQuery = useDebounce(batchQuery, CLIENT_SEARCH_DEBOUNCE_MS);

  const visibleBatches = useMemo(() => {
    const needle = debouncedBatchQuery.trim().toLowerCase();
    if (!needle) return batchOptions;
    return batchOptions.filter(
      (opt) => opt.value === draft.batch || opt.label.toLowerCase().includes(needle),
    );
  }, [batchOptions, debouncedBatchQuery, draft.batch]);

  function handleOpenChange(next: boolean) {
    if (next) {
      setDraft(values);
      setBatchQuery("");
    }
    setOpen(next);
  }

  function navigateWith(next: FilterDraftValues) {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (next.batch) params.set("batch", next.batch);
    if (next.template) params.set("template", next.template);
    if (next.status) params.set("status", next.status);
    if (next.email) params.set("email", next.email);
    if (next.retention) params.set("retention", next.retention);
    if (next.dateFrom) params.set("dateFrom", next.dateFrom);
    if (next.dateTo) params.set("dateTo", next.dateTo);
    if (next.sort && next.sort !== "newest") params.set("sort", next.sort);
    if (view !== "list") params.set("view", view);
    if (perPageParam) params.set("perPage", perPageParam);

    const base = orgHref(organizationSlug, "certificates");
    const qs = params.toString();
    router.replace((qs ? `${base}?${qs}` : base) as Route, { scroll: false });
    setOpen(false);
  }

  function applyPreset(preset: "7d" | "30d" | "month" | "year") {
    const range = presetRange(preset);
    setDraft((prev) => ({ ...prev, dateFrom: range.from, dateTo: range.to }));
  }

  return (
    <>
      <button
        type="button"
        onClick={() => handleOpenChange(true)}
        className={cn(
          buttonStyles({ variant: "secondary", size: "sm" }),
          "gap-2",
          activeCount > 0 && "border-brand/50 bg-brand/5 text-brand-strong hover:bg-brand/10",
        )}
      >
        <SlidersHorizontal className="size-4" aria-hidden="true" />
        <span>{t("app.certs.filter.button")}</span>
        {activeCount > 0 && (
          <span className="inline-flex size-5 items-center justify-center rounded-full bg-brand-strong text-[0.6875rem] font-bold tabular-nums text-brand-on">
            {activeCount}
          </span>
        )}
      </button>

      <AppSheet
        open={open}
        onOpenChange={handleOpenChange}
        size="md"
        title={t("app.certs.filter.title")}
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setDraft(EMPTY_DRAFT);
                navigateWith(EMPTY_DRAFT);
              }}
              className={buttonStyles({ variant: "ghost", size: "sm" })}
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              {t("app.certs.filter.resetAll")}
            </button>
            <button
              type="button"
              onClick={() => navigateWith(draft)}
              className={buttonStyles({ variant: "primary", size: "sm" })}
            >
              {t("app.certs.filter.apply")}
            </button>
          </div>
        }
      >
        <div className="space-y-5 px-5 py-5">
          <DateRangeFilterSection
            dateFrom={draft.dateFrom}
            dateTo={draft.dateTo}
            fieldClassName={fieldCls}
            labels={{
              title: t("app.certs.filter.dateLabel"),
              from: t("app.certs.filter.dateFrom"),
              to: t("app.certs.filter.dateTo"),
              presets: {
                "7d": t("app.certs.filter.preset7d"),
                "30d": t("app.certs.filter.preset30d"),
                month: t("app.certs.filter.presetMonth"),
                year: t("app.certs.filter.presetYear"),
              },
            }}
            onPreset={applyPreset}
            onChangeFrom={(value) => setDraft((prev) => ({ ...prev, dateFrom: value }))}
            onChangeTo={(value) => setDraft((prev) => ({ ...prev, dateTo: value }))}
          />

          <div className="space-y-2 border-t border-line pt-4">
            <label htmlFor="cf-batch" className="block text-sm font-medium text-ink">
              {t("app.batch.filterLabel")}
            </label>
            {batchOptions.length > 6 && (
              <input
                type="search"
                enterKeyHint="search"
                value={batchQuery}
                onChange={(e) => setBatchQuery(e.target.value)}
                placeholder={t("app.certs.filter.batchSearch")}
                className="h-9 w-full rounded-[10px] border border-line bg-surface/60 px-3 text-sm text-ink placeholder:text-ink-soft/80 focus:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
              />
            )}
            <select
              id="cf-batch"
              value={draft.batch}
              onChange={(e) => setDraft((prev) => ({ ...prev, batch: e.target.value }))}
              className={fieldCls}
            >
              <option value="">{t("app.batch.allBatches")}</option>
              {visibleBatches.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.count !== undefined ? `${opt.label} (${opt.count})` : opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-medium text-ink">
              {t("app.certs.filter.statusLabel")}
            </span>
            <SegmentedPills
              label={t("app.certs.filter.statusLabel")}
              value={draft.status}
              onChange={(next) => setDraft((prev) => ({ ...prev, status: next }))}
              options={[
                { value: "", label: t("app.certs.filter.all") },
                ...statusOptions.map((o) => ({
                  value: o.value as CertificateStatus,
                  label: o.label,
                })),
              ]}
            />
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-medium text-ink">
              {t("app.certs.filter.emailLabel")}
            </span>
            <SegmentedPills
              label={t("app.certs.filter.emailLabel")}
              value={draft.email}
              onChange={(next) => setDraft((prev) => ({ ...prev, email: next }))}
              options={[
                { value: "", label: t("app.certs.filter.all") },
                { value: "sent", label: t("app.certs.filter.emailSent") },
                { value: "unsent", label: t("app.certs.filter.emailUnsent") },
              ]}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="cf-template" className="block text-sm font-medium text-ink">
              {t("app.certs.filter.template")}
            </label>
            <select
              id="cf-template"
              value={draft.template}
              onChange={(e) => setDraft((prev) => ({ ...prev, template: e.target.value }))}
              className={fieldCls}
            >
              <option value="">{t("app.certs.filter.allTemplates")}</option>
              {templateOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor="cf-retention" className="block text-sm font-medium text-ink">
              {t("app.certs.retention.filterLabel")}
            </label>
            <select
              id="cf-retention"
              value={draft.retention}
              onChange={(e) => setDraft((prev) => ({ ...prev, retention: e.target.value }))}
              className={fieldCls}
            >
              <option value="">{t("app.certs.retention.filterAll")}</option>
              {retentionOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2 border-t border-line pt-4">
            <label htmlFor="cf-sort" className="block text-sm font-medium text-ink">
              {t("app.certs.filter.sortLabel")}
            </label>
            <select
              id="cf-sort"
              value={draft.sort || "newest"}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, sort: e.target.value as CertificateSort }))
              }
              className={fieldCls}
            >
              <option value="newest">{t("app.certs.filter.sortNewest")}</option>
              <option value="oldest">{t("app.certs.filter.sortOldest")}</option>
              <option value="name_asc">{t("app.certs.filter.sortNameAsc")}</option>
              <option value="name_desc">{t("app.certs.filter.sortNameDesc")}</option>
              <option value="number_asc">{t("app.certs.filter.sortNumberAsc")}</option>
              <option value="number_desc">{t("app.certs.filter.sortNumberDesc")}</option>
            </select>
          </div>
        </div>
      </AppSheet>
    </>
  );
}
