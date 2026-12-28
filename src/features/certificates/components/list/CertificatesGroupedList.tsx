import Link from "next/link";
import { Folder } from "lucide-react";
import type { ComponentProps } from "react";
import type { getT } from "@/contexts/language/server";
import { groupCertificatesByBatch, UNGROUPED_BATCH } from "../../issue-batches";
import type { CertificateRow } from "../../server";
import { CertificateListRow } from "./CertificateListRow";
import { GroupSelectCheckbox } from "./CertificateSelection";
import { buildCertificatesHref } from "./CertificatesFilterBar";

type TranslateFn = Awaited<ReturnType<typeof getT>>;
type RowLabels = ComponentProps<typeof CertificateListRow>["labels"];

interface CertificatesGroupedListProps {
  t: TranslateFn;
  rows: CertificateRow[];
  grouped: boolean;
  organizationSlug: string;
  activeBatchFilter: string;
  keep: Record<string, string | undefined>;
  origin: string;
  date: Intl.DateTimeFormat;
  rowLabels: RowLabels;
}

export function CertificatesGroupedList({
  t,
  rows,
  grouped,
  organizationSlug,
  activeBatchFilter,
  keep,
  origin,
  date,
  rowLabels,
}: CertificatesGroupedListProps) {
  if (!grouped) {
    return (
      <ul className="divide-y divide-line">
        {rows.map((row) => (
          <CertificateListRow
            key={row.id}
            row={row}
            origin={origin}
            showBatchBadge
            date={date}
            labels={rowLabels}
          />
        ))}
      </ul>
    );
  }

  const groups = groupCertificatesByBatch(rows);

  return (
    <div className="divide-y divide-line">
      {groups.map((group) => {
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
                <CertificateListRow
                  key={row.id}
                  row={row}
                  origin={origin}
                  showBatchBadge={false}
                  date={date}
                  labels={rowLabels}
                />
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
