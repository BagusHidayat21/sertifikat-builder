import type { Route } from "next";
import Image from "next/image";
import { ChevronDown, FileImage, Folder } from "lucide-react";
import { orgHref } from "@/components/app/nav";
import { imageSrc } from "@/features/verification";
import { formatDate, formatDateTime, type AppLanguage } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import type { IssueBatch } from "../../issue-batches";
import type { CertificateRow } from "../../server";
import { CertificatePreviewTrigger } from "../list/CertificateActions";
import { toCertificateView } from "../list/to-view";
import { BatchActionsBar } from "./BatchActionsBar";

const ITEMS_SHOWN = 200;

interface IssueBatchCardProps {
  batch: IssueBatch<CertificateRow>;
  slug: string;
  origin: string;
  canManage: boolean;
  language: AppLanguage;
  timeZone: string;
  namesSummary: string;
  labels: {
    noTemplate: string;
    count: (count: number) => string;
    templateOutdated: string;
    dated: (date: string) => string;
    valid: string;
    expired: string;
  };
}

/** Expandable batch card (Server Component) shown in `/org/[org]/issuance`. */
export function IssueBatchCard({
  batch,
  slug,
  origin,
  canManage,
  language,
  timeZone,
  namesSummary,
  labels,
}: IssueBatchCardProps) {
  const [latest] = batch.items;
  const thumbnail = imageSrc(latest?.thumbnailUrl ?? latest?.imageUrl);
  const many = batch.items.length > 1;
  const templateName = latest?.templateName ?? labels.noTemplate;
  const title = batch.batchName ?? templateName;
  const hidden = Math.max(0, batch.items.length - ITEMS_SHOWN);
  const batchIds = batch.items.map((item) => item.id);
  const batchLabel =
    batch.batchName ?? `${latest.templateName ?? "certificate"} ${batch.issueDate}`;
  const templateOutdated = Boolean(
    latest?.templateUpdatedAt &&
    new Date(latest.templateUpdatedAt).getTime() > new Date(batch.issuedAt).getTime() + 60_000,
  );
  const viewAllHref = batch.batchName
    ? (`${orgHref(slug, "certificates")}?batch=${encodeURIComponent(batch.batchName)}` as Route)
    : batch.templateId
      ? (`${orgHref(slug, "certificates")}?template=${batch.templateId}` as Route)
      : null;

  return (
    <li className="min-w-0">
      <details className="group/issue min-w-0">
        <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 transition-colors hover:bg-surface/50 sm:gap-4 sm:px-5 [&::-webkit-details-marker]:hidden">
          <span
            aria-hidden="true"
            className="hidden h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-[4px] bg-surface p-1 sm:flex"
          >
            {thumbnail ? (
              <span className="relative inline-flex max-h-full max-w-full items-center justify-center">
                {many && (
                  <span className="absolute inset-0 translate-x-1 -translate-y-1 rounded-[2px] border border-line bg-paper shadow-sm" />
                )}
                <Image
                  src={thumbnail}
                  alt=""
                  width={0}
                  height={0}
                  sizes="64px"
                  unoptimized
                  className="relative h-auto max-h-full w-auto max-w-full rounded-[2px] border border-line bg-paper object-contain shadow-sm"
                />
              </span>
            ) : (
              <FileImage className="size-4 text-ink-soft" />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              {batch.batchName && (
                <Folder aria-hidden="true" className="size-4 shrink-0 text-brand-strong" />
              )}
              <span className="truncate font-semibold text-ink">{title}</span>
              <span className="shrink-0 rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold tabular-nums text-brand-strong">
                {labels.count(batch.items.length)}
              </span>
              {templateOutdated && (
                <span className="hidden shrink-0 rounded-full bg-warning/15 px-2 py-0.5 text-xs font-semibold text-warning sm:inline">
                  {labels.templateOutdated}
                </span>
              )}
            </span>
            <span className="mt-0.5 block truncate text-sm text-ink-soft">
              {batch.batchName && <>{templateName} · </>}
              {namesSummary}
            </span>
          </span>
          <span className="hidden shrink-0 text-right text-sm md:block">
            <span className="block tabular-nums text-ink">
              {formatDateTime(batch.issuedAt, { language, timeZone })}
            </span>
            <span className="block text-ink-soft">
              {labels.dated(
                formatDate(batch.issueDate, { language, timeZone: "UTC", month: "long" }),
              )}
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
                    <span className="font-mono text-[0.8125rem]">{item.certificateNo}</span>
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
                    {certificate.expired ? labels.expired : labels.valid}
                  </span>
                </li>
              );
            })}
          </ul>
          <BatchActionsBar
            organizationSlug={slug}
            certificateIds={batchIds}
            label={batchLabel}
            currentName={batch.batchName}
            canManage={canManage}
            hiddenCount={hidden}
            issueAgainHref={
              batch.templateId
                ? (`${orgHref(slug, "issuance/new")}?template=${batch.templateId}` as Route)
                : null
            }
            viewAllHref={viewAllHref}
          />
        </div>
      </details>
    </li>
  );
}
