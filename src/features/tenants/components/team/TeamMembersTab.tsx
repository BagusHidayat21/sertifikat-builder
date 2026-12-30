"use client";

import { Check, Copy, RotateCcw, Search, Users, X } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/components/app/EmptyState";
import { UserAvatar } from "@/components/app/UserAvatar";
import { useViewMode, ViewModeToggle } from "@/components/app/ViewModeToggle";
import { buttonStyles } from "@/components/site/button-styles";
import { inputStyles } from "@/components/site/Field";
import { useLanguage } from "@/contexts/language";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { CLIENT_SEARCH_DEBOUNCE_MS, useDebounce } from "@/hooks/useDebounce";
import type { OrgRole } from "@/lib/auth/session-types";
import { cn } from "@/lib/utils";
import { MemberControls } from "./MemberControls";
import { ROLE_ORDER, RoleChip, type TeamMemberItem } from "./RoleChip";

type RoleFilter = "all" | OrgRole;
type SortKey = "role" | "name" | "newest";

interface TeamMembersTabProps {
  slug: string;
  members: TeamMemberItem[];
  activeInviteCount: number;
  onSelectMember: (member: TeamMemberItem) => void;
}

/** Searchable, filterable Team Members tab with persistent List / Card toggle. */
export function TeamMembersTab({
  slug,
  members,
  activeInviteCount,
  onSelectMember,
}: TeamMembersTabProps) {
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, CLIENT_SEARCH_DEBOUNCE_MS);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [sortBy, setSortBy] = useState<SortKey>("role");
  const [viewMode, setViewMode] = useViewMode("team-members", "list");
  const { isCopied, copy } = useCopyToClipboard(2000);

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    const list = members.filter((m) => {
      if (roleFilter !== "all" && m.role !== roleFilter) return false;
      if (!q) return true;
      return m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q);
    });
    return [...list].sort((a, b) => {
      if (sortBy === "name") return a.name.localeCompare(b.name);
      if (sortBy === "newest") {
        return new Date(b.joinedAt).getTime() - new Date(a.joinedAt).getTime();
      }
      const diff = ROLE_ORDER[a.role] - ROLE_ORDER[b.role];
      return diff !== 0 ? diff : a.name.localeCompare(b.name);
    });
  }, [members, debouncedQuery, roleFilter, sortBy]);

  const hasFilters = query.trim().length > 0 || roleFilter !== "all";

  return (
    <>
      <div className="flex flex-col gap-2 border-b border-line bg-surface/35 px-4 py-2.5 sm:flex-row sm:items-center sm:px-5">
        <div className="relative min-w-0 flex-1 sm:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-ink-soft"
            aria-hidden="true"
          />
          <input
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("app.team.searchPlaceholder")}
            className={cn(
              inputStyles,
              "h-9 w-full bg-paper pl-8.5 pr-8 text-xs [&::-webkit-search-cancel-button]:hidden",
            )}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={t("app.list.clearSearch")}
              className="absolute right-1.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-ink-soft hover:bg-surface hover:text-ink"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as RoleFilter)}
            aria-label={t("app.team.inviteRole")}
            className={cn(inputStyles, "h-9 w-auto min-w-[8.5rem] bg-paper py-0 pl-2.5 pr-7 text-xs")}
          >
            <option value="all">{t("app.team.filterAllRoles")}</option>
            <option value="owner">{t("app.role.owner")}</option>
            <option value="manager">{t("app.role.manager")}</option>
            <option value="staff">{t("app.role.staff")}</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            aria-label={t("app.certs.filter.sortLabel")}
            className={cn(inputStyles, "h-9 w-auto min-w-[8.5rem] bg-paper py-0 pl-2.5 pr-7 text-xs")}
          >
            <option value="role">{t("app.team.sortRole")}</option>
            <option value="name">{t("app.team.sortName")}</option>
            <option value="newest">{t("app.team.sortNewest")}</option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setRoleFilter("all");
              }}
              className={buttonStyles({ variant: "ghost", size: "sm", className: "h-9 px-2.5 text-xs" })}
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              {t("app.team.resetFilters")}
            </button>
          )}

          <ViewModeToggle mode={viewMode} onChange={setViewMode} />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title={t("app.team.noMatchTitle")}
          body={t("app.team.noMatchBody")}
          action={
            hasFilters ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setRoleFilter("all");
                }}
                className={buttonStyles({ variant: "secondary", size: "sm" })}
              >
                <RotateCcw aria-hidden="true" />
                {t("app.team.resetFilters")}
              </button>
            ) : undefined
          }
        />
      ) : viewMode === "card" ? (
        <ul className="grid grid-cols-1 gap-3.5 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
          {filtered.map((member) => (
            <li
              key={member.memberId}
              className="flex min-w-0 flex-col rounded-xl border border-line bg-paper p-4 transition-all hover:border-ink/25 hover:shadow-[0_12px_32px_-20px_rgb(14_42_71/0.4)]"
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => onSelectMember(member)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <UserAvatar name={member.name} avatarUrl={member.avatarUrl} />
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-ink">
                      <span className="truncate">{member.name}</span>
                      {member.isSelf && (
                        <span className="shrink-0 rounded bg-brand/10 px-1.5 py-0.5 text-[0.625rem] font-semibold text-brand-strong">
                          {t("app.team.you")}
                        </span>
                      )}
                    </p>
                    <p className="truncate text-xs text-ink-soft">{member.email}</p>
                  </div>
                </button>
                {member.role !== "owner" && member.canShowControls && (
                  <MemberControls
                    slug={slug}
                    memberId={member.memberId}
                    name={member.name}
                    role={member.role}
                    isSelf={member.isSelf}
                    canChangeRole={member.canChangeRole}
                    activeInviteCount={activeInviteCount}
                  />
                )}
              </div>
              <div className="mt-4 flex items-center justify-between gap-2 border-t border-line/70 pt-3">
                <RoleChip role={member.role} label={t(`app.role.${member.role}`)} />
                <span className="text-xs tabular-nums text-ink-soft">{member.joinedLabel}</span>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-surface/60 text-xs font-semibold text-ink-soft">
                <th scope="col" className="px-5 py-2.5 font-semibold">{t("app.team.members")}</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">{t("app.team.inviteRole")}</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">{t("app.team.col.status")}</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">{t("app.team.col.joined")}</th>
                <th scope="col" className="w-20 px-5 py-2.5 text-right">
                  <span className="sr-only">{t("app.list.actions")}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((member) => (
                <tr key={member.memberId} className="transition-colors hover:bg-surface/40">
                  <td className="px-5 py-3 align-middle">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onSelectMember(member)}
                        className="flex min-w-0 items-center gap-3 text-left"
                      >
                        <UserAvatar name={member.name} avatarUrl={member.avatarUrl} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-semibold text-ink hover:text-brand-strong">
                              {member.name}
                            </span>
                            {member.isSelf && (
                              <span className="shrink-0 rounded bg-brand/10 px-1.5 py-0.5 text-[0.625rem] font-semibold text-brand-strong">
                                {t("app.team.you")}
                              </span>
                            )}
                          </div>
                          <p className="truncate text-xs text-ink-soft">{member.email}</p>
                        </div>
                      </button>
                      {member.email !== "–" && (
                        <button
                          type="button"
                          aria-label={t("app.team.copyEmail")}
                          onClick={async () => {
                            if (await copy(member.email, member.memberId)) {
                              toast.success(t("app.team.emailCopied"));
                            }
                          }}
                          className="ml-auto hidden size-7 shrink-0 place-items-center rounded-md text-ink-soft hover:bg-surface hover:text-ink sm:grid"
                        >
                          {isCopied(member.memberId) ? (
                            <Check className="size-3.5 text-verified" aria-hidden="true" />
                          ) : (
                            <Copy className="size-3.5" aria-hidden="true" />
                          )}
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 align-middle">
                    <RoleChip role={member.role} label={t(`app.role.${member.role}`)} />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 align-middle">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "size-1.5 rounded-full",
                          member.active ? "bg-verified" : "bg-ink-soft/40",
                        )}
                      />
                      <span className={member.active ? "text-ink" : "text-ink-soft"}>
                        {member.active ? t("app.team.statusActive") : t("app.team.inactive")}
                      </span>
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 align-middle text-xs tabular-nums text-ink-soft">
                    {member.joinedLabel}
                  </td>
                  <td className="px-5 py-3 text-right align-middle">
                    {member.role === "owner" || !member.canShowControls ? (
                      <span className="inline-block size-8" aria-hidden="true" />
                    ) : (
                      <MemberControls
                        slug={slug}
                        memberId={member.memberId}
                        name={member.name}
                        role={member.role}
                        isSelf={member.isSelf}
                        canChangeRole={member.canChangeRole}
                        activeInviteCount={activeInviteCount}
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
