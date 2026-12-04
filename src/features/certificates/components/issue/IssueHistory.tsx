import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronDown, FileImage, History, RotateCcw } from "lucide-react";
import { EmptyState } from "@/components/app/EmptyState";
import { Panel, panelLinkClass } from "@/components/app/Panel";
import { orgHref } from "@/components/app/nav";
import { getLanguage, getT } from "@/contexts/language/server";
import { imageSrc } from "@/features/verification";
import { cn } from "@/lib/utils";
import { getSiteUrl } from "@/lib/utils/site-url";
import type { IssueBatch } from "../../issue-batches";
import type { CertificateRow } from "../../server";
import { CertificatePreviewTrigger } from "../list/CertificateActions";
import { CertificatePanelProvider } from "../list/CertificatePanelProvider";
import { toCertificateView } from "../list/to-view";
import { PrintBatchButton } from "./PrintBatchButton";

/** Recipients listed when an issue is opened; the rest are on the certificates page. */
const ITEMS_SHOWN = 20;

interface IssueHistoryProps {
  slug: string;
  canManage: boolean;
  batches: IssueBatch<CertificateRow>[];
}

/**
 * "Issue history": certificates made together shown as one issue (template, how many, who, when).
 * Opening an issue lists its recipients; each opens in the certificate side panel.
 */
export async function IssueHistory({ slug, canManage, batches }: IssueHistoryProps) {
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
  const names = (items: CertificateRow[]) => {
    const first = items
      .slice(0, 2)
      .map((item) => item.name)
      .join(", ");
    return items.length > 2
      ? t("app.issue.history.names", { names: first, count: items.length - 2 })
      : first;
  };

  return (
    <Panel
      id="issue-history"
      title={t("app.issue.history.title")}
      description={t("app.issue.history.lead")}
      flush
      action={
        batches.length > 0 && (
          <Link href={orgHref(slug, "sertifikat")} className={panelLinkClass}>
            {t("app.recent.all")}
            <ArrowRight aria-hidden="true" />
          </Link>
        )
      }
    >
      {batches.length === 0 ? (
        <EmptyState
          icon={History}
          title={t("app.issue.history.emptyTitle")}
          body={t("app.issue.history.emptyBody")}
        />
      ) : (
        <CertificatePanelProvider slug={slug} canManage={canManage}>
          <ul className="divide-y divide-line border-t border-line">
            {batches.map((batch) => {
              const [latest] = batch.items;
              const thumbnail = imageSrc(latest?.thumbnailUrl ?? latest?.imageUrl);
              const many = batch.items.length > 1;
              const templateName = latest?.templateName ?? t("app.issue.history.noTemplate");
              const hidden = batch.items.length - ITEMS_SHOWN;
              return (
                <li key={batch.key}>
                  <details className="group/issue">
                    <summary className="flex cursor-pointer list-none items-center gap-4 px-5 py-3.5 transition-colors hover:bg-surface/50 [&::-webkit-details-marker]:hidden">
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
                          <span className="truncate font-semibold text-ink">{templateName}</span>
                          <span className="shrink-0 rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold tabular-nums text-brand-strong">
                            {t("app.issue.history.count", { count: batch.items.length })}
                          </span>
                        </span>
                        <span className="mt-0.5 block truncate text-sm text-ink-soft">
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
                      <ul className="divide-y divide-line/70">
                        {batch.items.slice(0, ITEMS_SHOWN).map((item) => {
                          const certificate = toCertificateView(item, origin);
                          return (
                            <li
                              key={item.id}
                              className="flex items-center gap-4 px-5 py-2.5 sm:pl-24"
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
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line px-5 py-3 text-sm sm:pl-24">
                        {hidden > 0 && (
                          <span className="text-ink-soft">
                            {t("app.issue.history.hidden", { count: hidden })}
                          </span>
                        )}
                        <PrintBatchButton
                          certificateIds={batch.items.map((item) => item.id)}
                          label={`${latest.templateName ?? "sertifikat"} ${batch.issueDate}`}
                        />
                        {batch.templateId && (
                          <>
                            <Link
                              href={
                                `${orgHref(slug, "penerbitan/baru")}?template=${batch.templateId}` as Route
                              }
                              className={panelLinkClass}
                            >
                              <RotateCcw aria-hidden="true" />
                              {t("app.issue.history.again")}
                            </Link>
                            <Link
                              href={
                                `${orgHref(slug, "sertifikat")}?template=${batch.templateId}` as Route
                              }
                              className={panelLinkClass}
                            >
                              {t("app.issue.history.viewAll")}
                              <ArrowRight aria-hidden="true" />
                            </Link>
                          </>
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
