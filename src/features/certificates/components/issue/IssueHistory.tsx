import { ArrowRight, History } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/app/EmptyState";
import { FilterCombobox, type FilterOption } from "@/components/app/FilterCombobox";
import { ListSearch } from "@/components/app/ListSearch";
import { ViewModeFrame } from "@/components/app/ViewModeToggle";
import { Panel, panelLinkClass } from "@/components/app/Panel";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { getLanguage, getT } from "@/contexts/language/server";
import { getUserTimeZone } from "@/lib/i18n/server";
import { getSiteUrl } from "@/lib/utils/site-url";
import { UNGROUPED_BATCH, type IssueBatch } from "../../issue-batches";
import type { BatchOptionsResult, CertificateRow, IssueHistoryFilters } from "../../server";
import { CertificatePanelProvider } from "../list/CertificatePanelProvider";
import { IssueBatchCard } from "./IssueBatchCard";
import { IssueBatchGrid } from "./IssueBatchGrid";

interface IssueHistoryProps {
  slug: string;
  canManage: boolean;
  batches: IssueBatch<CertificateRow>[];
  filters: IssueHistoryFilters;
  templateOptions: { id: string; name: string }[];
  batchOptions: BatchOptionsResult;
}

/**
 * "Issue history": certificates grouped by their batch/group name (or template + date + short gap
 * when unnamed), searchable and filterable at the backend with scrollable filter dropdowns.
 */
export async function IssueHistory({
  slug,
  canManage,
  batches,
  filters,
  templateOptions,
  batchOptions,
}: IssueHistoryProps) {
  const [t, language, timeZone] = await Promise.all([getT(), getLanguage(), getUserTimeZone()]);
  const origin = getSiteUrl();
  const filtered = Boolean(filters.q || filters.template || filters.batch);
  const names = (items: CertificateRow[]) => {
    const first = items
      .slice(0, 2)
      .map((item) => item.name)
      .join(", ");
    return items.length > 2
      ? t("app.issue.history.names", { names: first, count: items.length - 2 })
      : first;
  };

  const batchFilterOptions: FilterOption[] = [
    ...batchOptions.batches.map((b) => ({ value: b.name, label: b.name, count: b.count })),
    ...(batchOptions.ungroupedCount > 0
      ? [
          {
            value: UNGROUPED_BATCH,
            label: t("app.batch.ungrouped"),
            count: batchOptions.ungroupedCount,
          },
        ]
      : []),
  ];
  const templateFilterOptions: FilterOption[] = templateOptions.map((tpl) => ({
    value: tpl.id,
    label: tpl.name,
  }));
  const hasAnyCerts =
    batches.length > 0 ||
    filtered ||
    batchOptions.batches.length > 0 ||
    batchOptions.ungroupedCount > 0;
  const cardLabels = {
    noTemplate: t("app.issue.history.noTemplate"),
    count: (count: number) => t("app.issue.history.count", { count }),
    templateOutdated: t("app.batch.templateOutdated"),
    dated: (date: string) => t("app.issue.history.dated", { date }),
    valid: t("app.recent.valid"),
    expired: t("app.recent.expired"),
  };

  return (
    <Panel
      id="issue-history"
      title={t("app.issue.history.title")}
      flush
      action={
        hasAnyCerts && (
          <Link href={orgHref(slug, "certificates")} className={panelLinkClass}>
            {t("app.recent.all")}
            <ArrowRight aria-hidden="true" />
          </Link>
        )
      }
    >
      {hasAnyCerts && (
        <div className="border-t border-line">
          <ListSearch
            q={filters.q}
            placeholder={t("app.batch.historySearch")}
            hasActiveFilters={filtered}
            resetHref={orgHref(slug, "issuance")}
          >
            <FilterCombobox
              name="batch"
              label={t("app.batch.filterLabel")}
              value={filters.batch}
              allLabel={t("app.batch.allBatches")}
              options={batchFilterOptions}
              searchPlaceholder={t("app.batch.searchOptions")}
              emptyLabel={t("app.batch.noOptions")}
            />
            <FilterCombobox
              name="template"
              label={t("app.certs.filter.template")}
              value={filters.template}
              allLabel={t("app.certs.filter.allTemplates")}
              options={templateFilterOptions}
              searchPlaceholder={t("app.batch.searchOptions")}
              emptyLabel={t("app.batch.noOptions")}
              align="right"
            />
          </ListSearch>
        </div>
      )}

      {batches.length === 0 ? (
        filtered ? (
          <EmptyState
            icon={History}
            title={t("app.certs.noMatch")}
            body={t("app.list.noMatchBody")}
            action={
              <Link
                href={orgHref(slug, "issuance")}
                className={buttonStyles({ variant: "secondary", size: "sm" })}
              >
                {t("app.certs.clearFilters")}
              </Link>
            }
          />
        ) : (
          <EmptyState
            icon={History}
            title={t("app.issue.history.emptyTitle")}
            body={t("app.issue.history.emptyBody")}
          />
        )
      ) : (
        <CertificatePanelProvider canManage={canManage}>
          <ViewModeFrame
            storageKey="issuance"
            defaultMode="list"
            meta={t("app.list.count", { count: batches.length })}
            list={
              <ul className="divide-y divide-line">
                {batches.map((batch) => (
                  <IssueBatchCard
                    key={batch.key}
                    batch={batch}
                    slug={slug}
                    origin={origin}
                    canManage={canManage}
                    language={language}
                    timeZone={timeZone}
                    namesSummary={names(batch.items)}
                    labels={cardLabels}
                  />
                ))}
              </ul>
            }
            card={
              <IssueBatchGrid
                batches={batches}
                slug={slug}
                language={language}
                names={names}
                labels={{
                  noTemplate: cardLabels.noTemplate,
                  count: cardLabels.count,
                  templateOutdated: cardLabels.templateOutdated,
                  dated: cardLabels.dated,
                  viewAll: t("app.recent.all"),
                }}
              />
            }
          />
        </CertificatePanelProvider>
      )}
    </Panel>
  );
}
