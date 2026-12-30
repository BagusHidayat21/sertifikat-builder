import type { Route } from "next";
import Link from "next/link";
import { Layers, LayoutGrid, List, X } from "lucide-react";
import type { FilterOption } from "@/components/app/FilterCombobox";
import { ListSearch } from "@/components/app/ListSearch";
import { orgHref } from "@/components/app/nav";
import type { getT } from "@/contexts/language/server";
import { cn } from "@/lib/utils";
import type { CertificateFilters, CertificateListView, CertificateSort } from "../../server";
import { CertificateFilterSheet } from "./CertificateFilterSheet";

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

interface FilterChip {
  key: string;
  label: string;
  value: string;
  href: Route;
}

function sortLabel(t: TranslateFn, sort: CertificateSort): string {
  switch (sort) {
    case "oldest":
      return t("app.certs.filter.sortOldest");
    case "name_asc":
      return t("app.certs.filter.sortNameAsc");
    case "name_desc":
      return t("app.certs.filter.sortNameDesc");
    case "number_asc":
      return t("app.certs.filter.sortNumberAsc");
    case "number_desc":
      return t("app.certs.filter.sortNumberDesc");
    default:
      return t("app.certs.filter.sortNewest");
  }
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
  const activeSort = filters.sort && filters.sort !== "newest" ? filters.sort : "";
  const chips: FilterChip[] = [];

  if (filters.batch) {
    const label = batchOptions.find((o) => o.value === filters.batch)?.label ?? filters.batch;
    chips.push({
      key: "batch",
      label: t("app.certs.filter.chipBatch"),
      value: label,
      href: buildCertificatesHref(organizationSlug, { ...keep, batch: undefined }),
    });
  }
  if (filters.template) {
    const label =
      templateOptions.find((o) => o.value === filters.template)?.label ?? filters.template;
    chips.push({
      key: "template",
      label: t("app.certs.filter.chipTemplate"),
      value: label,
      href: buildCertificatesHref(organizationSlug, { ...keep, template: undefined }),
    });
  }
  if (filters.status) {
    const label = statusOptions.find((o) => o.value === filters.status)?.label ?? filters.status;
    chips.push({
      key: "status",
      label: t("app.certs.filter.chipStatus"),
      value: label,
      href: buildCertificatesHref(organizationSlug, { ...keep, status: undefined }),
    });
  }
  if (filters.email) {
    chips.push({
      key: "email",
      label: t("app.certs.filter.chipEmail"),
      value:
        filters.email === "sent"
          ? t("app.certs.filter.emailSent")
          : t("app.certs.filter.emailUnsent"),
      href: buildCertificatesHref(organizationSlug, { ...keep, email: undefined }),
    });
  }
  if (filters.retention) {
    const label =
      retentionOptions.find((o) => o.value === filters.retention)?.label ?? filters.retention;
    chips.push({
      key: "retention",
      label: t("app.certs.filter.chipRetention"),
      value: label,
      href: buildCertificatesHref(organizationSlug, { ...keep, retention: undefined }),
    });
  }
  if (filters.dateFrom || filters.dateTo) {
    const value =
      filters.dateFrom && filters.dateTo
        ? `${filters.dateFrom} – ${filters.dateTo}`
        : filters.dateFrom
          ? `≥ ${filters.dateFrom}`
          : `≤ ${filters.dateTo}`;
    chips.push({
      key: "date",
      label: t("app.certs.filter.chipDate"),
      value,
      href: buildCertificatesHref(organizationSlug, {
        ...keep,
        dateFrom: undefined,
        dateTo: undefined,
      }),
    });
  }
  if (activeSort) {
    chips.push({
      key: "sort",
      label: t("app.certs.filter.chipSort"),
      value: sortLabel(t, activeSort),
      href: buildCertificatesHref(organizationSlug, { ...keep, sort: undefined }),
    });
  }

  return (
    <>
      <ListSearch
        q={filters.q}
        placeholder={t("app.certs.search")}
        singleRow
        keep={{
          batch: filters.batch || undefined,
          template: filters.template || undefined,
          status: filters.status || undefined,
          email: filters.email || undefined,
          retention: filters.retention || undefined,
          dateFrom: filters.dateFrom || undefined,
          dateTo: filters.dateTo || undefined,
          sort: activeSort || undefined,
          view: view !== "list" ? view : undefined,
          perPage: perPageParam,
        }}
        hasActiveFilters={filtered}
        resetHref={chips.length > 0 ? resetHref : undefined}
      >
        <CertificateFilterSheet
          organizationSlug={organizationSlug}
          q={filters.q}
          view={view}
          perPageParam={perPageParam}
          values={{
            batch: filters.batch,
            template: filters.template,
            status: filters.status,
            email: filters.email ?? "",
            retention: filters.retention ?? "",
            dateFrom: filters.dateFrom ?? "",
            dateTo: filters.dateTo ?? "",
            sort: activeSort,
          }}
          activeCount={chips.length}
          batchOptions={batchOptions}
          templateOptions={templateOptions}
          statusOptions={statusOptions}
          retentionOptions={retentionOptions}
        />
      </ListSearch>

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-line bg-surface/40 px-3 py-2 sm:px-4">
          {chips.map((chip) => (
            <Link
              key={chip.key}
              href={chip.href}
              aria-label={t("app.certs.filter.removeFilter", { label: `${chip.label}: ${chip.value}` })}
              className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-brand/25 bg-brand/5 px-2.5 py-0.5 text-xs text-ink transition-colors hover:border-brand/50 hover:bg-brand/10"
            >
              <span className="shrink-0 font-medium text-ink-soft">{chip.label}:</span>
              <span className="truncate font-semibold text-brand-strong">{chip.value}</span>
              <X className="size-3 shrink-0 text-ink-soft" aria-hidden="true" />
            </Link>
          ))}
          <Link
            href={resetHref}
            className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold text-brand-strong transition-colors hover:bg-brand/10 sm:hidden"
          >
            {t("app.list.resetFilters")}
          </Link>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface/35 px-3 py-2 text-xs sm:px-4">
        <span className="shrink-0 font-medium tabular-nums text-ink-soft">
          {t("app.batch.totalCount", { count: total })}
        </span>
        <div
          role="group"
          aria-label={t("app.batch.viewLabel")}
          className="inline-flex w-fit max-w-full items-center rounded-lg border border-line bg-surface p-0.5"
        >
          <Link
            href={buildCertificatesHref(organizationSlug, { ...keep, view: undefined })}
            className={cn(
              "inline-flex items-center justify-center gap-1 rounded-md px-2 py-1 font-medium transition-all sm:gap-1.5 sm:px-2.5",
              view === "list"
                ? "bg-paper text-ink shadow-sm ring-1 ring-line/60"
                : "text-ink-soft hover:text-ink",
            )}
          >
            <List className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{t("app.batch.viewList")}</span>
          </Link>
          <Link
            href={buildCertificatesHref(organizationSlug, { ...keep, view: "card" })}
            className={cn(
              "inline-flex items-center justify-center gap-1 rounded-md px-2 py-1 font-medium transition-all sm:gap-1.5 sm:px-2.5",
              view === "card"
                ? "bg-paper text-ink shadow-sm ring-1 ring-line/60"
                : "text-ink-soft hover:text-ink",
            )}
          >
            <LayoutGrid className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{t("app.batch.viewCard")}</span>
          </Link>
          <Link
            href={buildCertificatesHref(organizationSlug, { ...keep, view: "grouped" })}
            className={cn(
              "inline-flex items-center justify-center gap-1 rounded-md px-2 py-1 font-medium transition-all sm:gap-1.5 sm:px-2.5",
              view === "grouped"
                ? "bg-paper text-ink shadow-sm ring-1 ring-line/60"
                : "text-ink-soft hover:text-ink",
            )}
          >
            <Layers className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{t("app.batch.viewGrouped")}</span>
          </Link>
        </div>
      </div>
    </>
  );
}
