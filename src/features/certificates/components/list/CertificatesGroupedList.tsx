import Link from "next/link";
import { Folder } from "lucide-react";
import { Fragment } from "react";
import type { getT } from "@/contexts/language/server";
import { groupCertificatesByBatch, UNGROUPED_BATCH } from "../../issue-batches";
import type { CertificateRow } from "../../server";
import { CertificateListRow, type CertificateRowLabels } from "./CertificateListRow";
import { CertificateMobileRow } from "./CertificateMobileRow";
import { CertificatePageCheckbox, GroupSelectCheckbox } from "./CertificateSelection";
import { buildCertificatesHref } from "./CertificatesFilterBar";

type TranslateFn = Awaited<ReturnType<typeof getT>>;

interface CertificatesGroupedListProps {
  t: TranslateFn;
  rows: CertificateRow[];
  grouped: boolean;
  canManage: boolean;
  organizationSlug: string;
  activeBatchFilter: string;
  keep: Record<string, string | undefined>;
  origin: string;
  date: Intl.DateTimeFormat;
  rowLabels: CertificateRowLabels;
}

export function CertificatesGroupedList({
  t,
  rows,
  grouped,
  canManage,
  organizationSlug,
  activeBatchFilter,
  keep,
  origin,
  date,
  rowLabels,
}: CertificatesGroupedListProps) {
  const showBatchColumn = !grouped;
  const colCount = 5 + (canManage ? 1 : 0) + (showBatchColumn ? 1 : 0);
  const pageIds = rows.map((row) => row.id);

  const tableHeader = (
    <thead>
      <tr className="border-b border-line bg-surface/60 text-xs font-semibold text-ink-soft">
        {canManage && (
          <th scope="col" className="w-10 py-2.5 pl-4 pr-2 align-middle">
            <CertificatePageCheckbox pageIds={pageIds} />
          </th>
        )}
        <th scope="col" className={canManage ? "py-2.5 pl-2 pr-3 font-semibold" : "py-2.5 pl-4 pr-3 font-semibold"}>
          {t("app.recipients.col.certificates")}
        </th>
        <th scope="col" className="px-3 py-2.5 font-semibold">
          {t("app.issue.column.number")}
        </th>
        {showBatchColumn && (
          <th scope="col" className="px-3 py-2.5 font-semibold">
            {t("app.certs.filter.chipBatch")}
          </th>
        )}
        <th scope="col" className="px-3 py-2.5 font-semibold">
          {t("app.certs.filter.dateLabel")}
        </th>
        <th scope="col" className="px-3 py-2.5 font-semibold">
          {t("app.certs.filter.status")}
        </th>
        <th scope="col" className="w-20 py-2.5 pl-2 pr-4 text-right font-semibold">
          <span className="sr-only">{t("app.list.actions")}</span>
        </th>
      </tr>
    </thead>
  );

  if (!grouped) {
    return (
      <>
        <div className="md:hidden">
          {canManage && (
            <div className="flex items-center border-b border-line bg-surface/60 px-3 py-2">
              <CertificatePageCheckbox pageIds={pageIds} label={t("app.certs.select.page")} />
            </div>
          )}
          <ul className="divide-y divide-line">
            {rows.map((row) => (
              <CertificateMobileRow
                key={row.id}
                row={row}
                origin={origin}
                showBatchBadge
                showSelectColumn={canManage}
                date={date}
                labels={rowLabels}
              />
            ))}
          </ul>
        </div>
        <div className="hidden w-full max-w-full overflow-x-auto overscroll-x-contain md:block">
          <table className="w-full min-w-[780px] border-collapse text-left text-sm">
            {tableHeader}
            <tbody className="divide-y divide-line">
              {rows.map((row) => (
                <CertificateListRow
                  key={row.id}
                  row={row}
                  origin={origin}
                  showBatchColumn={showBatchColumn}
                  showSelectColumn={canManage}
                  date={date}
                  labels={rowLabels}
                />
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  }

  const groups = groupCertificatesByBatch(rows);

  return (
    <>
      <div className="divide-y divide-line md:hidden">
        {groups.map((group) => {
          const groupLabel = group.batchName ?? t("app.batch.ungrouped");
          const groupFilterValue = group.batchName ?? UNGROUPED_BATCH;
          return (
            <div key={group.batchName ?? "__ungrouped__"}>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-line bg-surface/60 px-3 py-2 text-sm">
                <GroupSelectCheckbox
                  ids={group.items.map((item) => item.id)}
                  label={t("app.batch.selectGroup", { name: groupLabel })}
                />
                <Folder className="size-4 shrink-0 text-brand-strong" aria-hidden="true" />
                <span className="min-w-0 break-words font-semibold text-ink">{groupLabel}</span>
                <span className="shrink-0 rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold tabular-nums text-brand-strong">
                  {t("app.issue.history.count", { count: group.items.length })}
                </span>
                {activeBatchFilter !== groupFilterValue && (
                  <Link
                    href={buildCertificatesHref(organizationSlug, {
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
                {group.items.map((row) => (
                  <CertificateMobileRow
                    key={row.id}
                    row={row}
                    origin={origin}
                    showBatchBadge={false}
                    showSelectColumn={canManage}
                    date={date}
                    labels={rowLabels}
                  />
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      <div className="hidden w-full max-w-full overflow-x-auto overscroll-x-contain md:block">
        <table className="w-full min-w-[720px] border-collapse text-left text-sm">
          {tableHeader}
          <tbody className="divide-y divide-line">
            {groups.map((group) => {
              const groupLabel = group.batchName ?? t("app.batch.ungrouped");
              const groupFilterValue = group.batchName ?? UNGROUPED_BATCH;
              return (
                <Fragment key={group.batchName ?? "__ungrouped__"}>
                  <tr className="bg-surface/60">
                    <td colSpan={colCount} className="px-4 py-2">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm">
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
                        {activeBatchFilter !== groupFilterValue && (
                          <Link
                            href={buildCertificatesHref(organizationSlug, {
                              ...keep,
                              batch: groupFilterValue,
                            })}
                            className="ml-auto shrink-0 text-xs font-semibold text-brand hover:underline"
                          >
                            {t("app.batch.filterThisGroup")}
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                  {group.items.map((row) => (
                    <CertificateListRow
                      key={row.id}
                      row={row}
                      origin={origin}
                      showBatchColumn={false}
                      showSelectColumn={canManage}
                      date={date}
                      labels={rowLabels}
                    />
                  ))}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
