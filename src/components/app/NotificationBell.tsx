"use client";

import type { Route } from "next";
import { Bell, CheckCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Menu, MenuContent, MenuTrigger } from "@/components/app/Menu";
import { useLanguage } from "@/contexts/language";
import { authFetch } from "@/lib/api/auth-fetch";
import { formatDateTime } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";

interface NotificationItem {
  id: string;
  tenant_id: string | null;
  type: string;
  title: string;
  body: string;
  action_url: string | null;
  read_at: string | null;
  created_at: string;
}

/** Header notification bell backed by `GET/PATCH /api/notifications`. */
export function NotificationBell() {
  const { t, language } = useLanguage();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await authFetch("/api/notifications");
      if (!res.ok) return;
      const body = (await res.json().catch(() => null)) as {
        items?: NotificationItem[];
        unreadCount?: number;
      } | null;
      if (!body) return;
      setItems(Array.isArray(body.items) ? body.items : []);
      setUnreadCount(Number(body.unreadCount ?? 0));
    } catch {
      // Non-fatal: bell stays quiet during transient errors.
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadNotifications();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadNotifications]);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      void loadNotifications();
    }
  }

  async function handleMarkAllRead() {
    const res = await authFetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    if (!res.ok) return;
    const nowIso = new Date().toISOString();
    setItems((prev) => prev.map((item) => ({ ...item, read_at: item.read_at ?? nowIso })));
    setUnreadCount(0);
  }

  async function handleItemClick(item: NotificationItem) {
    if (!item.read_at) {
      const res = await authFetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      });
      if (res.ok) {
        setItems((prev) =>
          prev.map((row) =>
            row.id === item.id ? { ...row, read_at: new Date().toISOString() } : row,
          ),
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    }
    setOpen(false);
    if (item.action_url && item.action_url.startsWith("/")) {
      router.push(item.action_url as Route);
    }
  }

  return (
    <Menu open={open} onOpenChange={handleOpenChange}>
      <MenuTrigger asChild>
        <button
          type="button"
          aria-label={t("app.notifications.title")}
          className="relative inline-flex size-9 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-surface hover:text-ink"
        >
          <Bell className="size-[1.125rem]" aria-hidden="true" />
          {unreadCount > 0 && (
            <span className="absolute right-1.5 top-1.5 inline-flex min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[0.625rem] font-bold leading-4 text-white">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
      </MenuTrigger>
      <MenuContent
        align="end"
        className="w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden p-0"
      >
        <div className="flex items-center justify-between border-b border-line px-3.5 py-2.5">
          <span className="text-xs font-semibold text-ink">{t("app.notifications.title")}</span>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void handleMarkAllRead()}
              className="inline-flex items-center gap-1 text-[0.6875rem] font-medium text-brand-strong hover:underline"
            >
              <CheckCheck className="size-3.5" aria-hidden="true" />
              {t("app.notifications.markAllRead")}
            </button>
          )}
        </div>
        {items.length === 0 ? (
          <p className="px-3.5 py-6 text-center text-xs text-ink-soft">
            {t("app.notifications.empty")}
          </p>
        ) : (
          <ul className="max-h-80 divide-y divide-line overflow-y-auto">
            {items.map((item) => {
              const unread = !item.read_at;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => void handleItemClick(item)}
                    className={cn(
                      "w-full px-3.5 py-2.5 text-left transition-colors hover:bg-surface/70",
                      unread && "bg-brand/5",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className={cn("text-xs text-ink", unread ? "font-semibold" : "font-medium")}>
                        {item.title}
                      </span>
                      {unread && (
                        <span className="mt-1 size-1.5 shrink-0 rounded-full bg-brand" aria-hidden="true" />
                      )}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[0.6875rem] text-ink-soft">{item.body}</p>
                    <p className="mt-1 text-[0.625rem] text-ink-soft">
                      {formatDateTime(item.created_at, { language })}
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </MenuContent>
    </Menu>
  );
}
