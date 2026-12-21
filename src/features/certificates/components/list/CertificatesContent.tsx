import type { Route } from "next";
import Link from "next/link";
import { FileBadge, Folder, Layers, List, Mail, Stamp } from "lucide-react";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { EmptyState } from "@/components/app/EmptyState";
import { FilterCombobox, type FilterOption } from "@/components/app/FilterCombobox";
import { ListSearch } from "@/components/app/ListSearch";
import { Pagination } from "@/components/app/Pagination";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { getLanguage, getT } from "@/contexts/language/server";
import { imageSrc } from "@/features/verification";
import { hasOrgRole, type Organization } from "@/lib/auth/session-types";
import { localeForLanguage } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import { PAGE_SIZE } from "@/lib/utils/list-params";
import { getSiteUrl } from "@/lib/utils/site-url";
import { groupCertificatesByBatch, UNGROUPED_BATCH } from "../../issue-batches";
import {
  type CertificateFilters,
  type CertificateListView,
  type CertificateRow,
  listBatchOptions,
  listCertificates,
  listTemplateOptions,
} from "../../server";
import {
  CertificateActions,
  CertificatePreviewTrigger,
  QuickCopyLinkButton,
} from "./CertificateActions";
import { CertificatePanelProvider } from "./CertificatePanelProvider";
import {
  CertificateCheckbox,
  CertificateSelectionBar,
  GroupSelectCheckbox,
} from "./CertificateSelection";
import { toCertificateView } from "./to-view";

function buildCertificatesHref(slug: string, params: Record<string, string | undefined>): Route {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) query.set(key, value);
  }
  const base = orgHref(slug, "certificates");
  const qs = query.toString();
  return (qs ? `${base}?${qs}` : base) as Route;
}

/** /org/[org]/sertifikat: every certificate issued by the organization, searchable and filterable. */
export async function CertificatesContent({
  organization,
  filters,
  view = "list",
}: {
  organization: Organization;
  filters: CertificateFilters;
  view?: CertificateListView;
}) {
  const [t, language] = await Promise.all([getT(), getLanguage()]);
  const canManage = hasOrgRole(organization.role, ["owner", "manager"]);
  const [{ rows, total }, templates, batchData] = await Promise.all([
    listCertificates(organization.id, filters),
    listTemplateOptions(organization.id),
    listBatchOptions(organization.id),
  ]);
  const origin = getSiteUrl();
  const date = new Intl.DateTimeFormat(localeForLanguage(language), {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  const makeView = (row: CertificateRow) => toCertificateView(row, origin);
  const filtered = Boolean(filters.q || filters.template || filters.status || filters.batch);
  const pageSize = filters.perPage ?? PAGE_SIZE;
  const perPageParam = pageSize !== PAGE_SIZE ? String(pageSize) : undefined;
  const keep = {
    q: filters.q || undefined,
    batch: filters.batch || undefined,
    template: filters.template || undefined,
    status: filters.status || undefined,
    view: view === "grouped" ? "grouped" : undefined,
    perPage: perPageParam,
  };
  const resetHref = buildCertificatesHref(organization.slug, {
    view: view === "grouped" ? "grouped" : undefined,
    perPage: perPageParam,
  });

  const batchOptions: FilterOption[] = [
    ...batchData.batches.map((b) => ({ value: b.name, label: b.name, count: b.count })),
    ...(batchData.ungroupedCount > 0
      ? [
          {
            value: UNGROUPED_BATCH,
            label: t("app.batch.ungrouped"),
            count: batchData.ungroupedCount,
          },
        ]
      : []),
  ];
  const templateOptions: FilterOption[] = templates.map((tpl) => ({
    value: tpl.id,
    label: tpl.name,
  }));
  const statusOptions: FilterOption[] = [
    { value: "valid", label: t("app.recent.valid") },
    { value: "expired", label: t("app.recent.expired") },
  ];

  const grouped = view === "grouped" ? groupCertificatesByBatch(rows) : null;

  const renderRow = (row: CertificateRow, showBatchBadge: boolean) => {
    const certificate = makeView(row);
    const expired = certificate.expired;
    const thumbnail = imageSrc(row.thumbnailUrl ?? row.imageUrl, row.updatedAt);
    return (
      <li
        key={row.id}
        className="flex items-center gap-2.5 px-3 py-2.5 hover:bg-surface/50 sm:gap-3 sm:px-4"
      >
        <CertificateCheckbox id={row.id} number={row.certificateNo} />
        <CertificatePreviewTrigger certificate={certificate} thumbnail={thumbnail}>
          <span className="font-mono text-xs text-ink/80 sm:text-[0.8125rem]">
            {row.certificateNo}
          </span>
          {row.templateName && <span className="truncate">· {row.templateName}</span>}
          {showBatchBadge && row.batchName && (
            <span className="inline-flex items-center gap-1 rounded-md bg-brand/10 px-1.5 py-0.5 text-[0.7rem] font-medium text-brand-strong sm:text-xs">
              <Folder className="size-3" aria-hidden="true" />
              {row.batchName}
            </span>
          )}
        </CertificatePreviewTrigger>
        <div className="hidden shrink-0 text-right text-sm md:block">
          <p className="text-ink">{date.format(new Date(row.issueDate))}</p>
          <p className="text-ink-soft">
            {row.expiredDate
              ? t("app.certs.until", { date: date.format(new Date(row.expiredDate)) })
              : t("app.certs.noExpiry")}
          </p>
        </div>
        <span
          className={cn(
            "hidden shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold sm:inline",
            expired ? "bg-danger/10 text-danger" : "bg-verified/10 text-verified",
          )}
        >
          {t(expired ? "app.recent.expired" : "app.recent.valid")}
        </span>
        {row.emailSentAt && (
          <span
            title={t("app.certs.emailSentAt", { date: date.format(new Date(row.emailSentAt)) })}
            className="hidden shrink-0 items-center gap-1 rounded-full bg-brand/10 px-2 py-0.5 text-xs font-medium text-brand-strong lg:inline-flex"
          >
            <Mail className="size-3" aria-hidden="true" />
            {t("app.certs.emailSent")}
          </span>
        )}
        <div className="flex shrink-0 items-center gap-1">
          <QuickCopyLinkButton certificate={certificate} />
          <CertificateActions certificate={certificate} />
        </div>
      </li>
    );
  };

  const issueButton = (
    <Link
      href={orgHref(organization.slug, "issuance/new")}
      className={buttonStyles({ size: "sm" })}
    >
      <Stamp aria-hidden="true" />
      {t("app.action.issue")}
    </Link>
  );

  return (
    <>
      <AppPageHeader
        title={t("app.nav.certificates")}
        description={t("app.certs.lead")}
        actions={issueButton}
      />

      <section
        aria-label={t("app.nav.certificates")}
        className="overflow-x-clip rounded-2xl border border-line bg-paper"
      >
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
            align="right"
          />
        </ListSearch>

        <div className="flex flex-col gap-2 border-b border-line px-3 py-2 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <div className="flex items-center justify-between gap-2 text-ink-soft sm:justify-start">
            <span>{t("app.batch.totalCount", { count: total })}</span>
            {filters.batch && (
              <Link
                href={buildCertificatesHref(organization.slug, {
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
              href={buildCertificatesHref(organization.slug, { ...keep, view: undefined })}
              className={cn(
                "inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors",
                view === "list" ? "bg-paper text-ink shadow-sm" : "text-ink-soft hover:text-ink",
              )}
            >
              <List className="size-3.5" aria-hidden="true" />
              {t("app.batch.viewList")}
            </Link>
            <Link
              href={buildCertificatesHref(organization.slug, { ...keep, view: "grouped" })}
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

        {rows.length === 0 ? (
          filtered ? (
            <EmptyState
              icon={FileBadge}
              title={t("app.certs.noMatch")}
              body={t("app.list.noMatchBody")}
              action={
                <Link
                  href={orgHref(organization.slug, "certificates")}
                  className={buttonStyles({ variant: "secondary", size: "sm" })}
                >
                  {t("app.certs.clearFilters")}
                </Link>
              }
            />
          ) : (
            <EmptyState
              icon={FileBadge}
              title={t("app.certs.emptyTitle")}
              body={t("app.certs.emptyBody")}
              action={issueButton}
            />
          )
        ) : (
          <CertificatePanelProvider canManage={canManage}>
            <CertificateSelectionBar
              pageIds={rows.map((row) => row.id)}
              total={total}
              organizationSlug={organization.slug}
              filters={{
                q: filters.q,
                template: filters.template,
                status: filters.status,
                batch: filters.batch,
              }}
            />
            {grouped ? (
              <div className="divide-y divide-line">
                {grouped.map((group) => {
                  const groupLabel = group.batchName ?? t("app.batch.ungrouped");
                  const groupFilterValue = group.batchName ?? UNGROUPED_BATCH;
                  return (
                    <div key={group.batchName ?? "__ungrouped__"}>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-line bg-surface/60 px-3 py-2 text-sm sm:px-4">
                        <GroupSelectCheckbox
                          ids={group.items.map((item) => item.id)}
                          label={t("app.batch.selectGroup", { name: groupLabel })}
                        />
                        <Folder className="size-4 shrink-0 text-brand-strong" aria-hidden="true" />
                        <span className="min-w-0 break-words font-semibold text-ink">
                          {groupLabel}
                        </span>
                        <span className="shrink-0 rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold tabular-nums text-brand-strong">
                          {t("app.issue.history.count", { count: group.items.length })}
                        </span>
                        {filters.batch !== groupFilterValue && (
                          <Link
                            href={buildCertificatesHref(organization.slug, {
                              ...keep,
                              batch: groupFilterValue,
                            })}
                            className="ml-auto shrink-0 text-xs font-semibold text-brand hover:underline"
                          >
                            {t("app.batch.filterThisGroup")}
                          </Link>
                        )}
                      </div>
                      <ul className="divide-y divide-line">
                        {group.items.map((row) => renderRow(row, false))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            ) : (
              <ul className="divide-y divide-line">{rows.map((row) => renderRow(row, true))}</ul>
            )}
          </CertificatePanelProvider>
        )}

        <Pagination
          path={orgHref(organization.slug, "certificates")}
          page={filters.page}
          total={total}
          params={keep}
          pageSize={pageSize}
        />
      </section>
    </>
  );
}
