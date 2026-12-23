"use client";

import { useState, type ReactNode } from "react";
import { Building2, ShieldCheck, User } from "lucide-react";

type TabId = "profile" | "security" | "orgs";

interface AccountTabsProps {
  labels: Record<TabId, string>;
  profile: ReactNode;
  security: ReactNode;
  orgs: ReactNode;
}

const TABS: Array<{ id: TabId; icon: typeof User }> = [
  { id: "profile", icon: User },
  { id: "security", icon: ShieldCheck },
  { id: "orgs", icon: Building2 },
];

/**
 * Compact tab switcher for /akun (Vercel/Clerk style): keeps each settings area
 * clean, wide, and above the fold with zero lopsided columns or vertical sprawl.
 */
export function AccountTabs({ labels, profile, security, orgs }: AccountTabsProps) {
  const [active, setActive] = useState<TabId>("profile");

  const content: Record<TabId, ReactNode> = { profile, security, orgs };

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        className="flex flex-nowrap items-center gap-1 overflow-x-auto overflow-y-hidden border-b border-line"
      >
        {TABS.map(({ id, icon: Icon }) => {
          const isActive = active === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActive(id)}
              className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors sm:px-4 ${
                isActive
                  ? "border-brand-strong text-ink"
                  : "border-transparent text-ink-soft hover:border-line hover:text-ink"
              }`}
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              {labels[id]}
            </button>
          );
        })}
      </div>

      <div role="tabpanel">{content[active]}</div>
    </div>
  );
}
