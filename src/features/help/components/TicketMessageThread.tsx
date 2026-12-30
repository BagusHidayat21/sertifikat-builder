"use client";

import type { Route } from "next";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { useLanguage } from "@/contexts/language";
import { formatDateTime } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import type { SupportTicketMessageRow, SupportTicketRow } from "../types";

interface TicketMessageThreadProps {
  ticket: SupportTicketRow;
  messages: SupportTicketMessageRow[];
  loading: boolean;
  mode: "customer" | "support";
  timeZone: string;
}

/** Ticket original description card and chronological reply thread. */
export function TicketMessageThread({
  ticket,
  messages,
  loading,
  mode,
  timeZone,
}: TicketMessageThreadProps) {
  const { t, language } = useLanguage();

  return (
    <div className="space-y-4 px-5 py-5">
      <div className="rounded-xl border border-line bg-surface/50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-soft">
          <span className="font-semibold text-ink">
            {ticket.creatorName ?? ticket.creatorEmail ?? t("app.support.customerBadge")}
            {mode === "support" &&
              (ticket.tenantId && ticket.tenantName ? (
                <>
                  {" · "}
                  <Link
                    href={`/admin/tenants/${ticket.tenantId}` as Route}
                    className="text-brand-strong hover:underline"
                  >
                    {ticket.tenantName}
                  </Link>
                </>
              ) : (
                <>
                  {" · "}
                  <span>{t("app.personal.badge")}</span>
                </>
              ))}
          </span>
          <span className="tabular-nums">
            {formatDateTime(ticket.createdAt, { language, timeZone })}
          </span>
        </div>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink">
          {ticket.description}
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-8 text-xs text-ink-soft">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          <span>{t("app.support.loadingReplies")}</span>
        </div>
      ) : messages.length === 0 ? (
        <p className="py-6 text-center text-xs text-ink-soft">{t("app.support.noReplies")}</p>
      ) : (
        <ul className="space-y-3">
          {messages.map((msg) => {
            const isSupport = msg.senderKind === "support";
            return (
              <li
                key={msg.id}
                className={cn(
                  "rounded-xl border p-3.5",
                  isSupport ? "border-brand/25 bg-brand/[0.04]" : "border-line bg-paper",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                    <span>{msg.senderName ?? (isSupport ? "Support" : "Customer")}</span>
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[0.625rem] font-semibold",
                        isSupport ? "bg-brand/15 text-brand-strong" : "bg-surface text-ink-soft",
                      )}
                    >
                      {t(isSupport ? "app.support.teamBadge" : "app.support.customerBadge")}
                    </span>
                  </span>
                  <span className="tabular-nums text-ink-soft">
                    {formatDateTime(msg.createdAt, { language, timeZone })}
                  </span>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-ink">
                  {msg.body}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
