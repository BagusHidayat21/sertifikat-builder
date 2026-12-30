"use client";

import Link from "next/link";
import { BookOpen, ExternalLink, Inbox, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import type { SupportTicketCategory, SupportTicketRow } from "../types";
import { CreateTicketDialog } from "./CreateTicketDialog";
import { HelpGuidesTab } from "./HelpGuidesTab";
import { HelpTicketsTab } from "./HelpTicketsTab";
import { TicketDetailSheet } from "./TicketDetailSheet";

interface HelpCenterProps {
  organizationSlug?: string;
  initialTickets: SupportTicketRow[];
  tableReady: boolean;
  timeZone: string;
}

type HelpTab = "guides" | "tickets";

/**
 * On-theme Help Center matching the dashboard's light-paper aesthetic (`AppPageHeader` +
 * `AccountTabs`-style underline tabs + real database-backed support tickets).
 */
export function HelpCenter({
  organizationSlug,
  initialTickets,
  tableReady,
  timeZone,
}: HelpCenterProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const [tab, setTab] = useState<HelpTab>("guides");
  const [createOpen, setCreateOpen] = useState(false);
  const [createCategory, setCreateCategory] = useState<SupportTicketCategory>("issuance");
  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);

  const openCount = useMemo(
    () =>
      initialTickets.filter((ticket) => ticket.status !== "resolved" && ticket.status !== "closed")
        .length,
    [initialTickets],
  );

  const activeTicket = useMemo(
    () =>
      activeTicketId
        ? (initialTickets.find((ticket) => ticket.id === activeTicketId) ?? null)
        : null,
    [activeTicketId, initialTickets],
  );

  function openCreateDialog(category?: SupportTicketCategory) {
    if (category) setCreateCategory(category);
    setCreateOpen(true);
  }

  return (
    <>
      <AppPageHeader
        title={t("app.nav.help")}
        actions={
          <>
            <Link href="/search" className={buttonStyles({ variant: "secondary", size: "sm" })}>
              <ExternalLink aria-hidden="true" />
              {t("site.nav.verify")}
            </Link>
            <button
              type="button"
              onClick={() => openCreateDialog()}
              className={buttonStyles({ size: "sm" })}
            >
              <Plus aria-hidden="true" />
              {t("app.helpCenter.newTicket")}
            </button>
          </>
        }
      />

      <div className="space-y-4">
        <div
          role="tablist"
          className="flex flex-nowrap items-center gap-1 overflow-x-auto overflow-y-hidden border-b border-line"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "guides"}
            onClick={() => setTab("guides")}
            className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors sm:px-4 ${
              tab === "guides"
                ? "border-brand-strong text-ink"
                : "border-transparent text-ink-soft hover:border-line hover:text-ink"
            }`}
          >
            <BookOpen className="size-4 shrink-0" aria-hidden="true" />
            <span>{t("app.helpCenter.tabGuides")}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === "tickets"}
            onClick={() => setTab("tickets")}
            className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors sm:px-4 ${
              tab === "tickets"
                ? "border-brand-strong text-ink"
                : "border-transparent text-ink-soft hover:border-line hover:text-ink"
            }`}
          >
            <Inbox className="size-4 shrink-0" aria-hidden="true" />
            <span>{t("app.helpCenter.tabTickets")}</span>
            {openCount > 0 && (
              <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-brand/15 px-1.5 py-0.5 text-[0.6875rem] font-semibold tabular-nums text-brand-strong">
                {openCount}
              </span>
            )}
          </button>
        </div>

        <div role="tabpanel">
          {tab === "guides" ? (
            <HelpGuidesTab
              organizationSlug={organizationSlug}
              onOpenTicket={(cat) => openCreateDialog(cat)}
            />
          ) : (
            <HelpTicketsTab
              tickets={initialTickets}
              tableReady={tableReady}
              timeZone={timeZone}
              onCreateTicket={() => openCreateDialog()}
              onSelectTicket={(ticket) => setActiveTicketId(ticket.id)}
            />
          )}
        </div>
      </div>

      <CreateTicketDialog
        key={createOpen ? `open-${createCategory}` : "closed"}
        open={createOpen}
        onOpenChange={setCreateOpen}
        organizationSlug={organizationSlug}
        initialCategory={createCategory}
        onCreated={() => {
          setTab("tickets");
          router.refresh();
        }}
      />

      <TicketDetailSheet
        ticket={activeTicket}
        mode="customer"
        organizationSlug={organizationSlug}
        timeZone={timeZone}
        onOpenChange={(open) => !open && setActiveTicketId(null)}
        onChanged={() => router.refresh()}
      />
    </>
  );
}
