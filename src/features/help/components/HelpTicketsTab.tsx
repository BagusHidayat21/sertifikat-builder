"use client";

import { Inbox, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { EmptyState } from "@/components/app/EmptyState";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { formatDateTime } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import type { SupportTicketRow, SupportTicketStatus } from "../types";
import {
  PRIORITY_BADGE_CLASSES,
  STATUS_BADGE_CLASSES,
  supportCategoryLabel,
} from "./ticket-badges";

interface HelpTicketsTabProps {
  tickets: SupportTicketRow[];
  tableReady: boolean;
  timeZone: string;
  onCreateTicket: () => void;
  onSelectTicket: (ticket: SupportTicketRow) => void;
}

const FILTER_OPTIONS: ReadonlyArray<"all" | SupportTicketStatus> = [
  "all",
  "open",
  "in_progress",
  "waiting_customer",
  "resolved",
  "closed",
];

/** Clean paper-themed table of the organization's submitted support tickets. */
export function HelpTicketsTab({
  tickets,
  tableReady,
  timeZone,
  onCreateTicket,
  onSelectTicket,
}: HelpTicketsTabProps) {
  const { t, language } = useLanguage();
  const [statusFilter, setStatusFilter] = useState<"all" | SupportTicketStatus>("all");

  const filtered = useMemo(() => {
    if (statusFilter === "all") return tickets;
    return tickets.filter((ticket) => ticket.status === statusFilter);
  }, [statusFilter, tickets]);

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-paper">
      {!tableReady && (
        <div className="border-b border-warning/30 bg-warning/10 px-4 py-2.5 text-xs text-ink">
          {t("app.helpCenter.migrationPending")}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2.5 sm:px-4">
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
          {FILTER_OPTIONS.map((opt) => {
            const active = statusFilter === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => setStatusFilter(opt)}
                className={cn(
                  "shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                  active
                    ? "border-brand bg-brand/10 text-brand-strong"
                    : "border-line bg-paper text-ink-soft hover:border-ink/30 hover:text-ink",
                )}
              >
                {opt === "all"
                  ? t("app.helpCenter.allCategories")
                  : t(`app.support.status.${opt}`)}
              </button>
            );
          })}
        </div>
        <span className="shrink-0 text-xs tabular-nums text-ink-soft">
          {t("app.list.count", { count: filtered.length })}
        </span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={t("app.helpCenter.emptyTicketsTitle")}
          body={t("app.helpCenter.emptyTicketsBody")}
          action={
            <button
              type="button"
              onClick={onCreateTicket}
              className={buttonStyles({ variant: "secondary", size: "sm" })}
            >
              <Plus aria-hidden="true" />
              {t("app.helpCenter.newTicket")}
            </button>
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead className="border-b border-line bg-surface/60 text-xs font-semibold text-ink-soft">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-semibold">
                  {t("app.support.ticketNo")}
                </th>
                <th scope="col" className="px-3 py-2.5 font-semibold">
                  {t("app.support.subject")}
                </th>
                <th scope="col" className="px-3 py-2.5 font-semibold">
                  {t("app.support.priority")}
                </th>
                <th scope="col" className="px-3 py-2.5 font-semibold">
                  {t("app.support.status")}
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-semibold">
                  {t("app.support.updated")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((ticket) => (
                <tr
                  key={ticket.id}
                  onClick={() => onSelectTicket(ticket)}
                  className="cursor-pointer transition-colors hover:bg-surface/50"
                >
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-[0.8125rem] font-medium text-ink-soft">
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
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
