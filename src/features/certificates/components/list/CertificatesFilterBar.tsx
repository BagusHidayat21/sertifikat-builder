import type { Route } from "next";
import Link from "next/link";
import { Layers, List } from "lucide-react";
import { FilterCombobox, type FilterOption } from "@/components/app/FilterCombobox";
import { ListSearch } from "@/components/app/ListSearch";
import { orgHref } from "@/components/app/nav";
import type { getT } from "@/contexts/language/server";
import { cn } from "@/lib/utils";
import type { CertificateFilters, CertificateListView } from "../../server";

type TranslateFn = Awaited<ReturnType<typeof getT>>;

export function buildCertificatesHref(
  slug: string,
  params: Record<string, string | undefined>,
): Route {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) query.set(key, value);
  }
  const base = orgHref(slug, "certificates");
  const qs = query.toString();
  return (qs ? `${base}?${qs}` : base) as Route;
}

interface CertificatesFilterBarProps {
  t: TranslateFn;
  organizationSlug: string;
  filters: CertificateFilters;
  view: CertificateListView;
  total: number;
  filtered: boolean;
  perPageParam: string | undefined;
  keep: Record<string, string | undefined>;
  resetHref: Route;
  batchOptions: FilterOption[];
  templateOptions: FilterOption[];
  statusOptions: FilterOption[];
  retentionOptions: FilterOption[];
}

export function CertificatesFilterBar({
  t,
  organizationSlug,
  filters,
  view,
  total,
  filtered,
  perPageParam,
  keep,
  resetHref,
  batchOptions,
  templateOptions,
  statusOptions,
  retentionOptions,
}: CertificatesFilterBarProps) {
  return (
    <>
      <ListSearch
        q={filters.q}
        placeholder={t("app.certs.search")}
        keep={{
          view: view === "grouped" ? "grouped" : undefined,
          perPage: perPageParam,
        }}
        hasActiveFilters={filtered}
        resetHref={resetHref}
      >
        <FilterCombobox
          name="batch"
          label={t("app.batch.filterLabel")}
          value={filters.batch}
          allLabel={t("app.batch.allBatches")}
          options={batchOptions}
          searchPlaceholder={t("app.batch.searchOptions")}
          emptyLabel={t("app.batch.noOptions")}
        />
        <FilterCombobox
          name="template"
          label={t("app.certs.filter.template")}
          value={filters.template}
          allLabel={t("app.certs.filter.allTemplates")}
          options={templateOptions}
          searchPlaceholder={t("app.batch.searchOptions")}
          emptyLabel={t("app.batch.noOptions")}
        />
        <FilterCombobox
          name="status"
          label={t("app.certs.filter.status")}
          value={filters.status}
          allLabel={t("app.certs.filter.allStatus")}
          options={statusOptions}
          searchPlaceholder={t("app.batch.searchOptions")}
          emptyLabel={t("app.batch.noOptions")}
        />
        <FilterCombobox
          name="retention"
          label={t("app.certs.retention.filterLabel")}
          value={filters.retention ?? ""}
          allLabel={t("app.certs.retention.filterAll")}
          options={retentionOptions}
          searchPlaceholder={t("app.batch.searchOptions")}
          emptyLabel={t("app.batch.noOptions")}
          align="right"
        />
      </ListSearch>

      <div className="flex flex-col gap-2 border-b border-line px-3 py-2 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <div className="flex items-center justify-between gap-2 text-ink-soft sm:justify-start">
          <span>{t("app.batch.totalCount", { count: total })}</span>
          {filters.batch && (
            <Link
              href={buildCertificatesHref(organizationSlug, {
                ...keep,
                batch: undefined,
              })}
              className="font-semibold text-brand hover:underline"
            >
              {t("app.batch.clearBatchFilter")}
            </Link>
          )}
        </div>
        <div
          role="group"
          aria-label={t("app.batch.viewLabel")}
          className="grid w-full grid-cols-2 rounded-lg border border-line bg-surface p-0.5 sm:inline-flex sm:w-auto"
        >
          <Link
            href={buildCertificatesHref(organizationSlug, { ...keep, view: undefined })}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors",
              view === "list" ? "bg-paper text-ink shadow-sm" : "text-ink-soft hover:text-ink",
            )}
          >
            <List className="size-3.5" aria-hidden="true" />
            {t("app.batch.viewList")}
          </Link>
          <Link
            href={buildCertificatesHref(organizationSlug, { ...keep, view: "grouped" })}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors",
              view === "grouped" ? "bg-paper text-ink shadow-sm" : "text-ink-soft hover:text-ink",
            )}
          >
            <Layers className="size-3.5" aria-hidden="true" />
            {t("app.batch.viewGrouped")}
          </Link>
        </div>
      </div>
    </>
  );
}
