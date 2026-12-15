import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronDown, FileImage, Folder, History, RotateCcw } from "lucide-react";
import { EmptyState } from "@/components/app/EmptyState";
import { FilterCombobox, type FilterOption } from "@/components/app/FilterCombobox";
import { ListSearch } from "@/components/app/ListSearch";
import { Panel, panelLinkClass } from "@/components/app/Panel";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { getLanguage, getT } from "@/contexts/language/server";
import { imageSrc } from "@/features/verification";
import { cn } from "@/lib/utils";
import { getSiteUrl } from "@/lib/utils/site-url";
import { UNGROUPED_BATCH, type IssueBatch } from "../../issue-batches";
import type { BatchOptionsResult, CertificateRow, IssueHistoryFilters } from "../../server";
import { CertificatePreviewTrigger } from "../list/CertificateActions";
import { CertificatePanelProvider } from "../list/CertificatePanelProvider";
import { toCertificateView } from "../list/to-view";
import { BatchRenameButton } from "./BatchRenameButton";
import { DeleteBatchButton } from "./DeleteBatchButton";
import { ExportBatchButton } from "./ExportBatchButton";
import { PrintBatchButton } from "./PrintBatchButton";
import { RerenderBatchButton } from "./RerenderBatchButton";
import { ZipBatchButton } from "./ZipBatchButton";

/** Recipients listed inside an opened issue (scrollable); the rest are on the certificates page. */
const ITEMS_SHOWN = 50;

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
  const [t, language] = await Promise.all([getT(), getLanguage()]);
  const locale = language === "id" ? "id-ID" : "en-GB";
  const issuedAt = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
  const dated = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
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

  return (
    <Panel
      id="issue-history"
      title={t("app.issue.history.title")}
      description={t("app.issue.history.lead")}
      flush
      action={
        hasAnyCerts && (
          <Link href={orgHref(slug, "sertifikat")} className={panelLinkClass}>
            {t("app.recent.all")}
            <ArrowRight aria-hidden="true" />
          </Link>
        )
      }
    >
      {hasAnyCerts && (
        <div className="border-t border-line">
          <ListSearch q={filters.q} placeholder={t("app.batch.historySearch")}>
            <FilterCombobox
              name="batch"
              label={t("app.batch.filterLabel")}
              value={filters.batch}
              allLabel={t("app.batch.allBatches")}
              options={batchFilterOptions}
              searchPlaceholder={t("app.batch.searchOptions")}
              emptyLabel={t("app.batch.noOptions")}
              className="sm:w-52"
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
              className="sm:w-48"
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
                href={orgHref(slug, "penerbitan")}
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
          <ul className="divide-y divide-line">
            {batches.map((batch) => {
              const [latest] = batch.items;
              const thumbnail = imageSrc(latest?.thumbnailUrl ?? latest?.imageUrl);
              const many = batch.items.length > 1;
              const templateName = latest?.templateName ?? t("app.issue.history.noTemplate");
              const title = batch.batchName ?? templateName;
              const hidden = batch.items.length - ITEMS_SHOWN;
              const batchIds = batch.items.map((item) => item.id);
              const batchLabel =
                batch.batchName ?? `${latest.templateName ?? "sertifikat"} ${batch.issueDate}`;
              const templateOutdated = Boolean(
                latest?.templateUpdatedAt &&
                new Date(latest.templateUpdatedAt).getTime() >
                  new Date(batch.issuedAt).getTime() + 60_000,
              );
              const viewAllHref = batch.batchName
                ? (`${orgHref(slug, "sertifikat")}?batch=${encodeURIComponent(batch.batchName)}` as Route)
                : batch.templateId
                  ? (`${orgHref(slug, "sertifikat")}?template=${batch.templateId}` as Route)
                  : null;
              return (
                <li key={batch.key} className="min-w-0">
                  <details className="group/issue min-w-0">
                    <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 transition-colors hover:bg-surface/50 sm:gap-4 sm:px-5 [&::-webkit-details-marker]:hidden">
                      <span
                        aria-hidden="true"
                        className="relative hidden h-12 w-16 shrink-0 sm:block"
                      >
                        {many && (
                          <span className="absolute inset-0 translate-x-1 -translate-y-1 rounded-[3px] border border-line bg-surface" />
                        )}
                        <span className="absolute inset-0 grid place-items-center overflow-hidden rounded-[3px] border border-line bg-surface">
                          {thumbnail ? (
                            <Image
                              src={thumbnail}
                              alt=""
                              fill
                              sizes="64px"
                              unoptimized
                              className="object-cover"
                            />
                          ) : (
                            <FileImage className="size-4 text-ink-soft" />
                          )}
                        </span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          {batch.batchName && (
                            <Folder
                              aria-hidden="true"
                              className="size-4 shrink-0 text-brand-strong"
                            />
                          )}
                          <span className="truncate font-semibold text-ink">{title}</span>
                          <span className="shrink-0 rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold tabular-nums text-brand-strong">
                            {t("app.issue.history.count", { count: batch.items.length })}
                          </span>
                          {templateOutdated && (
                            <span className="hidden shrink-0 rounded-full bg-warning/15 px-2 py-0.5 text-xs font-semibold text-warning sm:inline">
                              {t("app.batch.templateOutdated")}
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 block truncate text-sm text-ink-soft">
                          {batch.batchName && <>{templateName} · </>}
                          {names(batch.items)}
                        </span>
                      </span>
                      <span className="hidden shrink-0 text-right text-sm md:block">
                        <span className="block tabular-nums text-ink">
                          {issuedAt.format(new Date(batch.issuedAt))}
                        </span>
                        <span className="block text-ink-soft">
                          {t("app.issue.history.dated", {
                            date: dated.format(new Date(batch.issueDate)),
                          })}
                        </span>
                      </span>
                      <ChevronDown
                        aria-hidden="true"
                        className="size-4 shrink-0 text-ink-soft transition-transform group-open/issue:rotate-180 motion-reduce:transition-none"
                      />
                    </summary>

                    <div className="border-t border-line bg-surface/40">
                      <ul className="max-h-96 divide-y divide-line/70 overflow-y-auto overscroll-contain">
                        {batch.items.slice(0, ITEMS_SHOWN).map((item) => {
                          const certificate = toCertificateView(item, origin);
                          return (
                            <li
                              key={item.id}
                              className="flex min-w-0 items-center gap-3 px-4 py-2.5 sm:gap-4 sm:px-5 sm:pl-24"
                            >
                              <CertificatePreviewTrigger
                                certificate={certificate}
                                thumbnail={imageSrc(item.thumbnailUrl ?? item.imageUrl)}
                              >
                                <span className="font-mono text-[0.8125rem]">
                                  {item.certificateNo}
                                </span>
                                {item.email && <> · {item.email}</>}
                              </CertificatePreviewTrigger>
                              <span
                                className={cn(
                                  "hidden shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold sm:inline",
                                  certificate.expired
                                    ? "bg-danger/10 text-danger"
                                    : "bg-verified/10 text-verified",
                                )}
                              >
                                {t(certificate.expired ? "app.recent.expired" : "app.recent.valid")}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line px-4 py-3 text-sm sm:px-5 sm:pl-24">
                        {hidden > 0 && (
                          <span className="text-ink-soft">
                            {t("app.issue.history.hidden", { count: hidden })}
                          </span>
                        )}
                        <PrintBatchButton certificateIds={batchIds} label={batchLabel} />
                        <ZipBatchButton certificateIds={batchIds} label={batchLabel} />
                        <ExportBatchButton
                          organizationSlug={slug}
                          certificateIds={batchIds}
                          label={batchLabel}
                        />
                        {canManage && (
                          <>
                            <BatchRenameButton
                              organizationSlug={slug}
                              certificateIds={batchIds}
                              currentName={batch.batchName}
                            />
                            <RerenderBatchButton certificateIds={batchIds} />
                            <DeleteBatchButton organizationSlug={slug} certificateIds={batchIds} />
                          </>
                        )}
                        {batch.templateId && (
                          <Link
                            href={
                              `${orgHref(slug, "penerbitan/baru")}?template=${batch.templateId}` as Route
                            }
                            className={panelLinkClass}
                          >
                            <RotateCcw aria-hidden="true" />
                            {t("app.issue.history.again")}
                          </Link>
                        )}
                        {viewAllHref && (
                          <Link href={viewAllHref} className={panelLinkClass}>
                            {t("app.issue.history.viewAll")}
                            <ArrowRight aria-hidden="true" />
                          </Link>
                        )}
                      </div>
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        </CertificatePanelProvider>
      )}
    </Panel>
  );
}
