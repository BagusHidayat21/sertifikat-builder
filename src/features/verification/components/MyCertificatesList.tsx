"use client";

import type { Route } from "next";
import Link from "next/link";
import { Award, Check, Download, ExternalLink, Link2, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";

export interface MyCertificateItem {
  id: string;
  certificateNo: string;
  title: string;
  recipientName: string;
  tenantName: string | null;
  templateName: string | null;
  expired: boolean;
  issuedLabel: string | null;
  expiryLabel: string | null;
  thumbUrl: string | null;
  pdfHref: string | null;
  verifyPath: string;
  verifyUrl: string;
}

type StatusFilter = "all" | "valid" | "expired";

interface MyCertificatesListProps {
  items: MyCertificateItem[];
}

/**
 * Interactive recipient portal list: live search, status filter pills, summary counts,
 * certificate cards, PDF download, and one-click verify link copy.
 */
export function MyCertificatesList({ items }: MyCertificatesListProps) {
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    },
    [],
  );

  const counts = useMemo(() => {
    let valid = 0;
    let expired = 0;
    for (const item of items) {
      if (item.expired) expired += 1;
      else valid += 1;
    }
    return { total: items.length, valid, expired };
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (status === "valid" && item.expired) return false;
      if (status === "expired" && !item.expired) return false;
      if (!q) return true;
      return [
        item.title,
        item.certificateNo,
        item.tenantName,
        item.templateName,
        item.recipientName,
      ]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q));
    });
  }, [items, query, status]);

  async function handleCopyLink(item: MyCertificateItem) {
    try {
      await navigator.clipboard.writeText(item.verifyUrl);
      setCopiedId(item.id);
      toast.success(t("app.myCerts.linkCopied"));
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast.error(t("app.myCerts.copyFailed"));
    }
  }

  function resetFilters() {
    setQuery("");
    setStatus("all");
  }

  const filterOptions: Array<{ key: StatusFilter; label: string; count: number }> = [
    { key: "all", label: t("app.myCerts.filterAll"), count: counts.total },
    { key: "valid", label: t("app.myCerts.filterValid"), count: counts.valid },
    { key: "expired", label: t("app.myCerts.filterExpired"), count: counts.expired },
  ];

  return (
    <div className="space-y-5">
      {/* Summary bar */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-line bg-paper px-4 py-3">
          <p className="text-xs font-medium text-ink-soft">{t("app.myCerts.summaryTotal")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-ink">{counts.total}</p>
        </div>
        <div className="rounded-xl border border-line bg-paper px-4 py-3">
          <p className="text-xs font-medium text-ink-soft">{t("app.myCerts.summaryValid")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-verified">{counts.valid}</p>
        </div>
        <div className="rounded-xl border border-line bg-paper px-4 py-3">
          <p className="text-xs font-medium text-ink-soft">{t("app.myCerts.summaryExpired")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-danger">{counts.expired}</p>
        </div>
      </div>

      {/* Search + filter toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("app.myCerts.searchPlaceholder")}
            aria-label={t("app.myCerts.searchLabel")}
            className="h-10 w-full rounded-xl border border-line bg-paper pl-9 pr-9 text-sm text-ink placeholder:text-ink-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={t("app.myCerts.clearSearch")}
              className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-ink-soft transition-colors hover:bg-surface hover:text-ink"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t("app.myCerts.filterAll")}>
          {filterOptions.map((opt) => {
            const active = status === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={active}
                onClick={() => setStatus(opt.key)}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
                  active
                    ? "border-brand-strong bg-brand-strong text-on-brand"
                    : "border-line bg-paper text-ink-soft hover:bg-surface hover:text-ink",
                )}
              >
                <span>{opt.label}</span>
                <span
                  className={cn(
                    "tabular-nums",
                    active ? "text-on-brand/85" : "text-ink-soft/80",
                  )}
                >
                  {opt.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-line bg-paper px-6 py-10 text-center">
          <p className="text-sm font-semibold text-ink">{t("app.myCerts.noMatchesTitle")}</p>
          <p className="mx-auto mt-1 max-w-[44ch] text-sm text-ink-soft">
            {t("app.myCerts.noMatchesLead")}
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className={buttonStyles({ variant: "secondary", size: "sm", className: "mt-4" })}
          >
            {t("app.myCerts.resetFilters")}
          </button>
        </section>
      ) : (
        <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((item) => {
            const copied = copiedId === item.id;
            return (
              <li
                key={item.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-line bg-paper"
              >
                <div className="flex flex-1 gap-4 p-4">
                  <div className="h-20 w-28 shrink-0 overflow-hidden rounded-lg border border-line bg-surface">
                    {item.thumbUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.thumbUrl}
                        alt={item.certificateNo}
                        className="size-full object-cover"
                      />
                    ) : (
                      <div className="grid size-full place-items-center text-ink-soft">
                        <Award className="size-5" aria-hidden="true" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
                          item.expired
                            ? "bg-danger/10 text-danger"
                            : "bg-verified/10 text-verified",
                        )}
                      >
                        {t(item.expired ? "app.myCerts.expired" : "app.myCerts.valid")}
                      </span>
                      {item.tenantName && (
                        <span className="truncate text-xs text-ink-soft">{item.tenantName}</span>
                      )}
                    </div>
                    <h2 className="mt-1.5 truncate text-sm font-semibold text-ink">
                      {item.title}
                    </h2>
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
                    onClick={() => void handleCopyLink(item)}
                    className={buttonStyles({
                      variant: "ghost",
                      size: "sm",
                      className: cn("ml-auto", copied && "text-verified hover:text-verified"),
                    })}
                  >
                    {copied ? (
                      <Check aria-hidden="true" />
                    ) : (
                      <Link2 aria-hidden="true" />
                    )}
                    {t(copied ? "app.myCerts.linkCopied" : "app.myCerts.copyLink")}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
