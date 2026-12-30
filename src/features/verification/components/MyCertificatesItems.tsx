"use client";

import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { Award, Check, Download, ExternalLink, Link2 } from "lucide-react";
import type { ViewMode } from "@/components/app/ViewModeToggle";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import type { MyCertificateItem } from "./MyCertificatesList";

interface MyCertificatesItemsProps {
  items: MyCertificateItem[];
  mode: ViewMode;
  isCopied: (id: string) => boolean;
  onCopy: (item: MyCertificateItem) => void;
}

/** Card or compact list rendering for the recipient portal (`/my-certificates`). */
export function MyCertificatesItems({
  items,
  mode,
  isCopied,
  onCopy,
}: MyCertificatesItemsProps) {
  const { t } = useLanguage();

  if (mode === "list") {
    return (
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-paper">
        {items.map((item) => {
          const copied = isCopied(item.id);
          return (
            <li
              key={item.id}
              className="flex flex-wrap items-center gap-3 px-4 py-3 transition-colors hover:bg-surface/40 sm:flex-nowrap"
            >
              <div className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface p-1">
                {item.thumbUrl ? (
                  <Image
                    src={item.thumbUrl}
                    alt={item.certificateNo}
                    width={0}
                    height={0}
                    sizes="64px"
                    unoptimized
                    className="h-auto max-h-full w-auto max-w-full rounded-[2px] border border-line bg-paper object-contain shadow-sm"
                  />
                ) : (
                  <Award className="size-4 text-ink-soft" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">{item.title}</p>
                <p className="truncate text-xs text-ink-soft">
                  <span className="font-mono">{item.certificateNo}</span>
                  {item.tenantName && <> · {item.tenantName}</>}
                </p>
              </div>
              <span
                className={cn(
                  "hidden shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium sm:inline-flex",
                  item.expired ? "bg-danger/10 text-danger" : "bg-verified/10 text-verified",
                )}
              >
                {t(item.expired ? "app.myCerts.expired" : "app.myCerts.valid")}
              </span>
              <span className="hidden shrink-0 text-xs tabular-nums text-ink-soft lg:inline">
                {item.issuedLabel ?? "–"}
              </span>
              <div className="flex w-full shrink-0 items-center justify-end gap-1.5 sm:w-auto">
                <Link
                  href={item.verifyPath as Route}
                  className={buttonStyles({ variant: "secondary", size: "sm" })}
                >
                  <ExternalLink aria-hidden="true" />
                  {t("app.myCerts.view")}
                </Link>
                {item.pdfHref && (
                  <a
                    href={item.pdfHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t("app.myCerts.downloadPdf")}
                    className={buttonStyles({ variant: "ghost", size: "icon" })}
                  >
                    <Download aria-hidden="true" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => onCopy(item)}
                  aria-label={t(copied ? "app.myCerts.linkCopied" : "app.myCerts.copyLink")}
                  className={buttonStyles({
                    variant: "ghost",
                    size: "icon",
                    className: cn(copied && "text-verified hover:text-verified"),
                  })}
                >
                  {copied ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {items.map((item) => {
        const copied = isCopied(item.id);
        return (
          <li
            key={item.id}
            className="flex flex-col overflow-hidden rounded-2xl border border-line bg-paper transition-all hover:border-ink/25 hover:shadow-[0_12px_32px_-20px_rgb(14_42_71/0.4)]"
          >
            <div className="flex flex-1 gap-4 p-4">
              <div className="flex h-20 w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface p-1.5">
                {item.thumbUrl ? (
                  <Image
                    src={item.thumbUrl}
                    alt={item.certificateNo}
                    width={0}
                    height={0}
                    sizes="112px"
                    unoptimized
                    className="h-auto max-h-full w-auto max-w-full rounded-[3px] border border-line bg-paper object-contain shadow-sm"
                  />
                ) : (
                  <Award className="size-5 text-ink-soft" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
                      item.expired ? "bg-danger/10 text-danger" : "bg-verified/10 text-verified",
                    )}
                  >
                    {t(item.expired ? "app.myCerts.expired" : "app.myCerts.valid")}
                  </span>
                  {item.tenantName && (
                    <span className="truncate text-xs text-ink-soft">{item.tenantName}</span>
                  )}
                </div>
                <h2 className="mt-1.5 truncate text-sm font-semibold text-ink">{item.title}</h2>
                <p className="mt-0.5 truncate font-mono text-xs text-ink-soft">
                  {item.certificateNo}
                </p>
                <p className="mt-1 text-xs text-ink-soft">
                  {item.issuedLabel && t("app.myCerts.issued", { date: item.issuedLabel })}
                  {item.issuedLabel && " · "}
                  {item.expiryLabel
                    ? t("app.myCerts.expires", { date: item.expiryLabel })
                    : t("app.myCerts.permanent")}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-line bg-surface/50 px-4 py-2.5">
              <Link
                href={item.verifyPath as Route}
                className={buttonStyles({ variant: "secondary", size: "sm" })}
              >
                <ExternalLink aria-hidden="true" />
                {t("app.myCerts.view")}
              </Link>
              {item.pdfHref && (
                <a
                  href={item.pdfHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonStyles({ variant: "ghost", size: "sm" })}
                >
                  <Download aria-hidden="true" />
                  {t("app.myCerts.downloadPdf")}
                </a>
              )}
              <button
                type="button"
                onClick={() => onCopy(item)}
                className={buttonStyles({
                  variant: "ghost",
                  size: "sm",
                  className: cn("ml-auto", copied && "text-verified hover:text-verified"),
                })}
              >
                {copied ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />}
                {t(copied ? "app.myCerts.linkCopied" : "app.myCerts.copyLink")}
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
