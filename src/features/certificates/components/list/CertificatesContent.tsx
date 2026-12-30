import Link from "next/link";
import { FileBadge, Stamp } from "lucide-react";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { EmptyState } from "@/components/app/EmptyState";
import type { FilterOption } from "@/components/app/FilterCombobox";
import { Pagination } from "@/components/app/Pagination";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { getLanguage, getT } from "@/contexts/language/server";
import { hasOrgRole, type Organization } from "@/lib/auth/session-types";
import { localeForLanguage } from "@/lib/i18n/format";
import { PAGE_SIZE } from "@/lib/utils/list-params";
import { getSiteUrl } from "@/lib/utils/site-url";
import { UNGROUPED_BATCH } from "../../issue-batches";
import {
  type CertificateFilters,
  type CertificateListView,
  listBatchOptions,
  listCertificates,
  listTemplateOptions,
} from "../../server";
import { CertificateCardGrid } from "./CertificateCardGrid";
import { CertificatePanelProvider } from "./CertificatePanelProvider";
import { CertificatePageCheckbox, CertificateSelectionBar } from "./CertificateSelection";
import { buildCertificatesHref, CertificatesFilterBar } from "./CertificatesFilterBar";
import { CertificatesGroupedList } from "./CertificatesGroupedList";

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
  const filtered = Boolean(
    filters.q ||
      filters.template ||
      filters.status ||
      filters.retention ||
      filters.email ||
      filters.dateFrom ||
      filters.dateTo ||
      (filters.sort && filters.sort !== "newest") ||
      filters.batch,
  );
  const pageSize = filters.perPage ?? PAGE_SIZE;
  const perPageParam = pageSize !== PAGE_SIZE ? String(pageSize) : undefined;
  const keep = {
    q: filters.q || undefined,
    batch: filters.batch || undefined,
    template: filters.template || undefined,
    status: filters.status || undefined,
    email: filters.email || undefined,
    retention: filters.retention || undefined,
    dateFrom: filters.dateFrom || undefined,
    dateTo: filters.dateTo || undefined,
    sort: filters.sort && filters.sort !== "newest" ? filters.sort : undefined,
    view: view !== "list" ? view : undefined,
    perPage: perPageParam,
  };
  const resetHref = buildCertificatesHref(organization.slug, {
    view: view !== "list" ? view : undefined,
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
  const retentionOptions: FilterOption[] = [
    { value: "active", label: t("app.certs.retention.active") },
    { value: "expiring_soon", label: t("app.certs.retention.expiring_soon") },
    { value: "grace_period", label: t("app.certs.retention.grace_period") },
    { value: "archived", label: t("app.certs.retention.archived") },
  ];

  const rowLabels = {
    until: (formatted: string) => t("app.certs.until", { date: formatted }),
    noExpiry: t("app.certs.noExpiry"),
    valid: t("app.recent.valid"),
    expired: t("app.recent.expired"),
    emailSent: t("app.certs.emailSent"),
    emailSentAt: (formatted: string) => t("app.certs.emailSentAt", { date: formatted }),
    retention: {
      expiring_soon: t("app.certs.retention.expiring_soon"),
      grace_period: t("app.certs.retention.grace_period"),
      archived: t("app.certs.retention.archived"),
    },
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
      <AppPageHeader title={t("app.nav.certificates")} actions={issueButton} />

      <section
        aria-label={t("app.nav.certificates")}
        className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-line bg-paper"
      >
        <CertificatesFilterBar
          t={t}
          organizationSlug={organization.slug}
          filters={filters}
          view={view}
          total={total}
          filtered={filtered}
          perPageParam={perPageParam}
          keep={keep}
          resetHref={resetHref}
          batchOptions={batchOptions}
          templateOptions={templateOptions}
          statusOptions={statusOptions}
          retentionOptions={retentionOptions}
        />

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
                retention: filters.retention ?? "",
                email: filters.email ?? "",
                dateFrom: filters.dateFrom ?? "",
                dateTo: filters.dateTo ?? "",
                batch: filters.batch,
              }}
            />
            {view === "card" ? (
              <>
                {canManage && (
                  <div className="flex items-center border-b border-line bg-surface/40 px-4 py-2">
                    <CertificatePageCheckbox
                      pageIds={rows.map((row) => row.id)}
                      label={t("app.certs.select.page")}
                    />
                  </div>
                )}
                <CertificateCardGrid rows={rows} origin={origin} date={date} labels={rowLabels} />
              </>
            ) : (
              <CertificatesGroupedList
                t={t}
                rows={rows}
                grouped={view === "grouped"}
                canManage={canManage}
                organizationSlug={organization.slug}
                activeBatchFilter={filters.batch}
                keep={keep}
                origin={origin}
                date={date}
                rowLabels={rowLabels}
              />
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
