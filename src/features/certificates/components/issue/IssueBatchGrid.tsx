import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Calendar, FileImage, Folder } from "lucide-react";
import { orgHref } from "@/components/app/nav";
import { imageSrc } from "@/features/verification";
import { formatDate, type AppLanguage } from "@/lib/i18n/format";
import type { IssueBatch } from "../../issue-batches";
import type { CertificateRow } from "../../server";

interface IssueBatchGridProps {
  batches: IssueBatch<CertificateRow>[];
  slug: string;
  language: AppLanguage;
  names: (items: CertificateRow[]) => string;
  labels: {
    noTemplate: string;
    count: (count: number) => string;
    templateOutdated: string;
    dated: (date: string) => string;
    viewAll: string;
  };
}

/** Aesthetic card grid for issuance batches (Server Component). */
export function IssueBatchGrid({
  batches,
  slug,
  language,
  names,
  labels,
}: IssueBatchGridProps) {
  return (
    <ul className="grid grid-cols-1 gap-3.5 p-3.5 sm:grid-cols-2 sm:gap-4 sm:p-5 xl:grid-cols-3">
      {batches.map((batch) => {
        const [latest] = batch.items;
        const thumbnail = imageSrc(latest?.thumbnailUrl ?? latest?.imageUrl);
        const many = batch.items.length > 1;
        const templateName = latest?.templateName ?? labels.noTemplate;
        const title = batch.batchName ?? templateName;
        const templateOutdated = Boolean(
          latest?.templateUpdatedAt &&
            new Date(latest.templateUpdatedAt).getTime() > new Date(batch.issuedAt).getTime() + 60_000,
        );
        const viewAllHref = batch.batchName
          ? (`${orgHref(slug, "certificates")}?batch=${encodeURIComponent(batch.batchName)}` as Route)
          : batch.templateId
            ? (`${orgHref(slug, "certificates")}?template=${batch.templateId}` as Route)
            : orgHref(slug, "certificates");

        return (
          <li
            key={batch.key}
            className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-paper transition-all hover:border-ink/25 hover:shadow-[0_12px_32px_-20px_rgb(14_42_71/0.45)]"
          >
            <Link
              href={viewAllHref}
              className="relative flex aspect-[16/10] items-center justify-center overflow-hidden bg-surface p-4"
            >
              {thumbnail ? (
                <div className="relative inline-flex max-h-full max-w-full items-center justify-center">
                  {many && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 translate-x-1.5 -translate-y-1.5 rounded-[4px] border border-line bg-paper shadow-sm"
                    />
                  )}
                  <Image
                    src={thumbnail}
                    alt=""
                    width={0}
                    height={0}
                    sizes="(min-width: 1280px) 24vw, (min-width: 640px) 42vw, 85vw"
                    unoptimized
                    className="relative h-auto max-h-full w-auto max-w-full rounded-[4px] border border-line bg-paper object-contain shadow-[0_6px_16px_-6px_rgb(14_42_71/0.22)] transition-transform duration-300 motion-safe:group-hover:scale-[1.03]"
                  />
                </div>
              ) : (
                <div className="grid aspect-[4/3] w-28 place-items-center rounded-[4px] border border-line bg-paper shadow-sm">
                  <FileImage className="size-6 text-ink-soft" aria-hidden="true" />
                </div>
              )}
              <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                <span className="rounded-full bg-paper/95 px-2.5 py-0.5 text-[0.6875rem] font-semibold tabular-nums text-brand-strong shadow-sm backdrop-blur-sm">
                  {labels.count(batch.items.length)}
                </span>
                {templateOutdated && (
                  <span className="rounded-full bg-paper/95 px-2 py-0.5 text-[0.6875rem] font-semibold text-warning shadow-sm backdrop-blur-sm">
                    {labels.templateOutdated}
                  </span>
                )}
              </div>
            </Link>

            <div className="flex flex-1 flex-col gap-2 border-t border-line p-3.5">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-ink">
                  {batch.batchName && (
                    <Folder className="size-3.5 shrink-0 text-brand-strong" aria-hidden="true" />
                  )}
                  <span className="truncate">{title}</span>
                </p>
                <p className="mt-0.5 line-clamp-2 text-xs text-ink-soft">
                  {batch.batchName && <>{templateName} · </>}
                  {names(batch.items)}
                </p>
              </div>
              <div className="mt-auto flex items-center justify-between gap-2 border-t border-line/70 pt-2.5 text-xs">
                <span className="inline-flex min-w-0 items-center gap-1 text-ink-soft">
                  <Calendar className="size-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {formatDate(batch.issueDate, { language, timeZone: "UTC", month: "short" })}
                  </span>
                </span>
                <Link
                  href={viewAllHref}
                  className="inline-flex shrink-0 items-center gap-1 font-semibold text-brand-strong hover:underline"
                >
                  <span>{labels.viewAll}</span>
                  <ArrowRight className="size-3" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
