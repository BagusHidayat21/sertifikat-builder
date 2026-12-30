"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, Inbox, Search, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { inputStyles } from "@/components/site/Field";
import { useLanguage } from "@/contexts/language";
import { TicketDetailSheet } from "@/features/help/components/TicketDetailSheet";
import {
  PRIORITY_BADGE_CLASSES,
  STATUS_BADGE_CLASSES,
  supportCategoryLabel,
} from "@/features/help/components/ticket-badges";
import { SUPPORT_PRIORITIES, SUPPORT_STATUSES, type SupportTicketRow } from "@/features/help/types";
import { SEARCH_DEBOUNCE_MS } from "@/hooks/useDebounce";
import { formatDateTime } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";

interface AdminSupportInboxProps {
  tickets: SupportTicketRow[];
  tableReady: boolean;
  initialQuery: string;
  initialStatus: string;
  initialPriority: string;
  timeZone: string;
}

/** Platform support ticket queue & live reply drawer in `/admin/support`. */
export function AdminSupportInbox({
  tickets,
  tableReady,
  initialQuery,
  initialStatus,
  initialPriority,
  timeZone,
}: AdminSupportInboxProps) {
  const { t, language } = useLanguage();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [q, setQ] = useState(initialQuery);
  const [status, setStatus] = useState(initialStatus);
  const [priority, setPriority] = useState(initialPriority);
  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isComposingRef = useRef(false);

  const cancelPending = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => cancelPending, [cancelPending]);

  const counts = useMemo(() => {
    const map = { open: 0, in_progress: 0, waiting_customer: 0, resolved: 0 };
    for (const item of tickets) {
      if (item.status === "open") map.open += 1;
      else if (item.status === "in_progress") map.in_progress += 1;
      else if (item.status === "waiting_customer") map.waiting_customer += 1;
      else if (item.status === "resolved") map.resolved += 1;
    }
    return map;
  }, [tickets]);

  const activeTicket = useMemo(
    () => (activeTicketId ? (tickets.find((item) => item.id === activeTicketId) ?? null) : null),
    [activeTicketId, tickets],
  );

  const applyFilters = useCallback(
    (nextQ: string, nextStatus: string, nextPriority: string) => {
      const params = new URLSearchParams();
      if (nextQ.trim()) params.set("q", nextQ.trim());
      if (nextStatus !== "all") params.set("status", nextStatus);
      if (nextPriority !== "all") params.set("priority", nextPriority);
      const qs = params.toString();
      const currentQs = new URLSearchParams(window.location.search).toString();
      if (qs === currentQs) return;
      const href = (qs ? `/admin/support?${qs}` : "/admin/support") as Route;
      startTransition(() => {
        router.replace(href, { scroll: false });
      });
    },
    [router, startTransition],
  );

  const scheduleFilters = useCallback(
    (nextQ: string, nextStatus: string, nextPriority: string) => {
      cancelPending();
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        applyFilters(nextQ, nextStatus, nextPriority);
      }, SEARCH_DEBOUNCE_MS);
    },
    [applyFilters, cancelPending],
  );

  return (
    <div className="space-y-4">
      {!tableReady && (
        <div className="rounded-2xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-ink">
          {t("app.helpCenter.migrationPending")}
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-line bg-paper p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-soft">
              {t("app.support.status.open")}
            </span>
            <Inbox className="size-4 text-brand-strong" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-ink">{counts.open}</p>
        </div>

        <div className="rounded-2xl border border-line bg-paper p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-soft">
              {t("app.support.status.in_progress")}
            </span>
            <Clock className="size-4 text-warning" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-ink">{counts.in_progress}</p>
        </div>

        <div className="rounded-2xl border border-line bg-paper p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-soft">
              {t("app.support.status.waiting_customer")}
            </span>
            <Clock className="size-4 text-ink-soft" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-ink">{counts.waiting_customer}</p>
        </div>

        <div className="rounded-2xl border border-line bg-paper p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-soft">
              {t("app.support.status.resolved")}
            </span>
            <CheckCircle2 className="size-4 text-verified" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-ink">{counts.resolved}</p>
        </div>
      </section>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          cancelPending();
          applyFilters(q, status, priority);
        }}
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-paper p-3"
      >
        <div className="relative min-w-[14rem] flex-1">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-soft"
            aria-hidden="true"
          />
          <input
            type="search"
            enterKeyHint="search"
            value={q}
            onChange={(e) => {
              const next = e.target.value;
              setQ(next);
              cancelPending();
              if (!isComposingRef.current) {
                scheduleFilters(next, status, priority);
              }
            }}
            onCompositionStart={() => {
              isComposingRef.current = true;
              cancelPending();
            }}
            onCompositionEnd={(e) => {
              isComposingRef.current = false;
              scheduleFilters(e.currentTarget.value, status, priority);
            }}
            placeholder={t("admin.support.searchPlaceholder")}
            className={cn(
              inputStyles,
              "h-8 w-full pl-8 pr-7 text-xs [&::-webkit-search-cancel-button]:hidden",
            )}
          />
          {q && (
            <button
              type="button"
              onClick={() => {
                cancelPending();
                setQ("");
                applyFilters("", status, priority);
              }}
              aria-label={t("app.list.clearSearch")}
              className="absolute right-1.5 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded text-ink-soft hover:bg-surface hover:text-ink"
            >
              <X className="size-3" aria-hidden="true" />
            </button>
          )}
        </div>
        <select
          value={status}
          aria-label={t("app.support.status")}
          onChange={(e) => {
            cancelPending();
            setStatus(e.target.value);
            applyFilters(q, e.target.value, priority);
          }}
          className={cn(inputStyles, "h-8 w-40 text-xs")}
        >
          <option value="all">{t("admin.support.allStatuses")}</option>
          {SUPPORT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`app.support.status.${s}`)}
            </option>
          ))}
        </select>
        <select
          value={priority}
          aria-label={t("app.support.priority")}
          onChange={(e) => {
            cancelPending();
            setPriority(e.target.value);
            applyFilters(q, status, e.target.value);
          }}
          className={cn(inputStyles, "h-8 w-36 text-xs")}
        >
          <option value="all">{t("admin.support.allPriorities")}</option>
          {SUPPORT_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {t(`app.support.priority.${p}`)}
            </option>
          ))}
        </select>
      </form>

      <div className="overflow-hidden rounded-2xl border border-line bg-paper">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-surface/60 text-xs font-semibold text-ink-soft">
                <th className="px-4 py-2.5 font-semibold">{t("app.support.ticketNo")}</th>
                <th className="px-3 py-2.5 font-semibold">{t("app.support.subject")}</th>
                <th className="px-3 py-2.5 font-semibold">{t("admin.col.tenant")}</th>
                <th className="px-3 py-2.5 font-semibold">{t("app.support.priority")}</th>
                <th className="px-3 py-2.5 font-semibold">{t("app.support.status")}</th>
                <th className="px-4 py-2.5 text-right font-semibold">{t("app.support.updated")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {tickets.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-ink-soft">
                    {t("admin.support.empty")}
                  </td>
                </tr>
              ) : (
                tickets.map((ticket) => (
                  <tr
                    key={ticket.id}
                    onClick={() => setActiveTicketId(ticket.id)}
                    className="cursor-pointer transition-colors hover:bg-surface/50"
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[0.8125rem] text-ink-soft">
                      {ticket.ticketNo}
                    </td>
                    <td className="max-w-0 px-3 py-3">
                      <p className="truncate font-semibold text-ink">{ticket.subject}</p>
                      <p className="truncate text-xs text-ink-soft">
                        {supportCategoryLabel(
                          ticket.category,
                          language,
                          t("app.support.category.other"),
                        )}
                      </p>
                    </td>
                    <td className="max-w-[180px] truncate px-3 py-3 text-ink-soft">
                      <p className="truncate text-sm text-ink">
                        {ticket.tenantName ?? t("app.personal.badge")}
                      </p>
                      <p className="truncate text-xs text-ink-soft">
                        {ticket.creatorName ?? ticket.creatorEmail ?? "–"}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2 py-0.5 text-xs font-semibold",
                          PRIORITY_BADGE_CLASSES[ticket.priority],
                        )}
                      >
                        {t(`app.support.priority.${ticket.priority}`)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold",
                          STATUS_BADGE_CLASSES[ticket.status],
                        )}
                      >
                        {t(`app.support.status.${ticket.status}`)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-xs tabular-nums text-ink-soft">
                      {formatDateTime(ticket.lastReplyAt, { language, timeZone })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <TicketDetailSheet
        ticket={activeTicket}
        mode="support"
        timeZone={timeZone}
        onOpenChange={(open) => !open && setActiveTicketId(null)}
        onChanged={() => router.refresh()}
      />
    </div>
  );
}
