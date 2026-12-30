"use client";

import { Loader2, Send } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AppSheet } from "@/components/app/AppSheet";
import { buttonStyles } from "@/components/site/button-styles";
import { inputStyles } from "@/components/site/Field";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import {
  adminReplySupportTicketAction,
  adminUpdateSupportTicketAction,
  listTicketMessagesAction,
  replySupportTicketAction,
  updateOrgTicketStatusAction,
} from "../actions";
import {
  SUPPORT_PRIORITIES,
  SUPPORT_STATUSES,
  type SupportTicketMessageRow,
  type SupportTicketPriority,
  type SupportTicketRow,
  type SupportTicketStatus,
} from "../types";
import {
  PRIORITY_BADGE_CLASSES,
  STATUS_BADGE_CLASSES,
  supportCategoryLabel,
} from "./ticket-badges";
import { TicketMessageThread } from "./TicketMessageThread";

interface TicketDetailSheetProps {
  ticket: SupportTicketRow | null;
  mode: "customer" | "support";
  organizationSlug?: string;
  timeZone: string;
  onOpenChange: (open: boolean) => void;
  onChanged: () => void;
}

/** Shared ticket conversation & status drawer used by both /org/[org]/help and /admin/support. */
export function TicketDetailSheet({
  ticket,
  mode,
  organizationSlug,
  timeZone,
  onOpenChange,
  onChanged,
}: TicketDetailSheetProps) {
  const { t, language } = useLanguage();
  const [messages, setMessages] = useState<SupportTicketMessageRow[]>([]);
  const [loadedForId, setLoadedForId] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [updatingMeta, setUpdatingMeta] = useState(false);

  const ticketId = ticket?.id ?? null;
  const loading = Boolean(ticketId && loadedForId !== ticketId);
  const visibleMessages = loadedForId === ticketId ? messages : [];

  useEffect(() => {
    if (!ticketId) return;
    let active = true;
    void listTicketMessagesAction({
      ticketId,
      mode,
      ...(mode === "customer" && organizationSlug ? { slug: organizationSlug } : {}),
    }).then((res) => {
      if (!active) return;
      setMessages(res.ok ? res.messages : []);
      setLoadedForId(ticketId);
    });
    return () => {
      active = false;
    };
  }, [ticketId, mode, organizationSlug]);

  async function handleSendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ticket || !reply.trim() || sending) return;
    setSending(true);
    const res =
      mode === "support"
        ? await adminReplySupportTicketAction({ ticketId: ticket.id, body: reply.trim() })
        : await replySupportTicketAction({
            ...(organizationSlug ? { slug: organizationSlug } : {}),
            ticketId: ticket.id,
            body: reply.trim(),
          });
    setSending(false);
    if (!res.ok) {
      toast.error(t("app.support.replyFailed"));
      return;
    }
    setReply("");
    toast.success(t("app.support.replySent"));
    const refreshed = await listTicketMessagesAction({
      ticketId: ticket.id,
      mode,
      ...(mode === "customer" && organizationSlug ? { slug: organizationSlug } : {}),
    });
    if (refreshed.ok) {
      setMessages(refreshed.messages);
      setLoadedForId(ticket.id);
    }
    onChanged();
  }

  async function handleAdminUpdate(patch: {
    status?: SupportTicketStatus;
    priority?: SupportTicketPriority;
  }) {
    if (!ticket || updatingMeta) return;
    setUpdatingMeta(true);
    const res = await adminUpdateSupportTicketAction({ ticketId: ticket.id, ...patch });
    setUpdatingMeta(false);
    if (!res.ok) {
      toast.error(t("app.support.replyFailed"));
      return;
    }
    toast.success(t("app.support.statusUpdated"));
    onChanged();
  }

  async function handleCustomerToggleStatus() {
    if (!ticket || updatingMeta) return;
    const next = ticket.status === "closed" ? "open" : "closed";
    setUpdatingMeta(true);
    const res = await updateOrgTicketStatusAction({
      ...(organizationSlug ? { slug: organizationSlug } : {}),
      ticketId: ticket.id,
      status: next,
    });
    setUpdatingMeta(false);
    if (!res.ok) {
      toast.error(t("app.support.replyFailed"));
      return;
    }
    toast.success(t("app.support.statusUpdated"));
    onChanged();
  }

  return (
    <AppSheet
      open={Boolean(ticket)}
      onOpenChange={onOpenChange}
      size="xl"
      title={ticket ? ticket.subject : ""}
      aside={
        ticket ? (
          <span className="font-mono text-xs font-medium text-ink-soft">{ticket.ticketNo}</span>
        ) : undefined
      }
      description={
        ticket ? (
          <span className="inline-flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold",
                STATUS_BADGE_CLASSES[ticket.status],
              )}
            >
              {t(`app.support.status.${ticket.status}`)}
            </span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold",
                PRIORITY_BADGE_CLASSES[ticket.priority],
              )}
            >
              {t(`app.support.priority.${ticket.priority}`)}
            </span>
            <span className="text-xs text-ink-soft">
              · {supportCategoryLabel(ticket.category, language, t("app.support.category.other"))}
            </span>
          </span>
        ) : undefined
      }
      footer={
        ticket ? (
          <form onSubmit={(e) => void handleSendReply(e)} className="flex w-full flex-col gap-2.5">
            <textarea
              rows={3}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder={t("app.support.replyPlaceholder")}
              className={cn(inputStyles, "h-auto min-h-[5rem] w-full resize-y py-2")}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              {mode === "customer" ? (
                <button
                  type="button"
                  disabled={updatingMeta}
                  onClick={() => void handleCustomerToggleStatus()}
                  className={buttonStyles({ variant: "secondary", size: "sm" })}
                >
                  {ticket.status === "closed"
                    ? t("app.support.reopenTicket")
                    : t("app.support.closeTicket")}
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={t("app.support.status")}
                    disabled={updatingMeta}
                    value={ticket.status}
                    onChange={(e) =>
                      void handleAdminUpdate({ status: e.target.value as SupportTicketStatus })
                    }
                    className={cn(inputStyles, "h-8 w-auto py-0 text-xs")}
                  >
                    {SUPPORT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {t(`app.support.status.${s}`)}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={t("app.support.priority")}
                    disabled={updatingMeta}
                    value={ticket.priority}
                    onChange={(e) =>
                      void handleAdminUpdate({ priority: e.target.value as SupportTicketPriority })
                    }
                    className={cn(inputStyles, "h-8 w-auto py-0 text-xs")}
                  >
                    {SUPPORT_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {t(`app.support.priority.${p}`)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <button
                type="submit"
                disabled={sending || !reply.trim()}
                className={buttonStyles({ size: "sm" })}
              >
                {sending ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="size-3.5" aria-hidden="true" />
                )}
                {t("app.support.replySubmit")}
              </button>
            </div>
          </form>
        ) : undefined
      }
    >
      {ticket && (
        <TicketMessageThread
          ticket={ticket}
          messages={visibleMessages}
          loading={loading}
          mode={mode}
          timeZone={timeZone}
        />
      )}
    </AppSheet>
  );
}
