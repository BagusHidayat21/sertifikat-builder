"use client";

import type { Route } from "next";
import Link from "next/link";
import { Search, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { inputStyles } from "@/components/site/Field";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import type { Member } from "@/features/members";
import { CLIENT_SEARCH_DEBOUNCE_MS, useDebounce } from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";

interface RecipientPickerProps {
  members: Member[];
  selected: string[];
  onChange: (ids: string[]) => void;
  recipientsHref: Route;
}

const checkbox = "size-4 shrink-0 rounded border-line accent-brand";

/** Pick saved recipients: search, select all that match, see how many are picked. */
export function RecipientPicker({
  members,
  selected,
  onChange,
  recipientsHref,
}: RecipientPickerProps) {
  const { t } = useLanguage();
  const [q, setQ] = useState("");
  const debouncedQ = useDebounce(q, CLIENT_SEARCH_DEBOUNCE_MS);
  const picked = useMemo(() => new Set(selected), [selected]);
  const shown = useMemo(() => {
    const needle = debouncedQ.trim().toLowerCase();
    if (!needle) return members;
    return members.filter((m) =>
      [m.name, m.email, m.organization].some((v) => v?.toLowerCase().includes(needle)),
    );
  }, [members, debouncedQ]);
  const allShownPicked = shown.length > 0 && shown.every((m) => picked.has(m.id));

  if (members.length === 0) {
    return (
      <div className="grid place-items-center gap-3 rounded-xl border border-dashed border-line px-6 py-10 text-center">
        <Users className="size-6 text-ink-soft" aria-hidden="true" />
        <p className="max-w-sm text-sm text-ink-soft">{t("app.issue.list.empty")}</p>
        <Link href={recipientsHref} className={buttonStyles({ variant: "secondary", size: "sm" })}>
          {t("app.issue.list.manage")}
        </Link>
      </div>
    );
  }

  function toggleAll() {
    const next = new Set(picked);
    for (const m of shown) {
      if (allShownPicked) next.delete(m.id);
      else next.add(m.id);
    }
    onChange([...next]);
  }

  function toggle(id: string) {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange([...next]);
  }

  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <div className="flex flex-col gap-3 border-b border-line bg-surface/50 p-3 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <span className="sr-only">{t("app.issue.list.search")}</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft"
            aria-hidden="true"
          />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("app.issue.list.search")}
            className={cn(inputStyles, "h-10 pl-9")}
          />
        </label>
        <p className="shrink-0 text-sm font-semibold text-ink" aria-live="polite">
          {t("app.issue.list.picked", { count: selected.length, total: members.length })}
        </p>
      </div>

      <label className="flex items-center gap-3 border-b border-line px-4 py-2.5 text-sm font-semibold text-ink">
        <input
          type="checkbox"
          checked={allShownPicked}
          onChange={toggleAll}
          disabled={shown.length === 0}
          className={checkbox}
        />
        {debouncedQ.trim()
          ? t("app.issue.list.pickMatches", { count: shown.length })
          : t("app.issue.list.pickAll", { count: shown.length })}
      </label>

      <ul className="max-h-80 divide-y divide-line overflow-y-auto">
        {shown.map((member) => (
          <li key={member.id}>
            <label
              className={cn(
                "flex cursor-pointer items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface/60",
                picked.has(member.id) && "bg-brand/5",
              )}
            >
              <input
                type="checkbox"
                checked={picked.has(member.id)}
                onChange={() => toggle(member.id)}
                className={checkbox}
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink">{member.name}</span>
                <span className="block truncate text-xs text-ink-soft">
                  {[member.email, member.organization].filter(Boolean).join(" · ") || "–"}
                </span>
              </span>
            </label>
          </li>
        ))}
        {shown.length === 0 && (
          <li className="px-4 py-8 text-center text-sm text-ink-soft">
            {t("app.issue.list.noMatch")}
          </li>
        )}
      </ul>
    </div>
  );
}
