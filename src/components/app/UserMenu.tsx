"use client";

import Image from "next/image";
import Link from "next/link";
import { ChevronsUpDown, LayoutGrid, LogOut, ScanSearch, UserRound } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "./Menu";
import { orgInitials } from "./OrgMark";

interface UserMenuProps {
  name: string;
  email: string;
  avatarUrl: string | null;
  /** `avatar`: a round button for the top bar. `card`: name and email, for the sidebar's foot. */
  variant?: "avatar" | "card";
  className?: string;
}

function Avatar({ name, avatarUrl }: { name: string; avatarUrl: string | null }) {
  if (avatarUrl) {
    return (
      <Image
        src={avatarUrl}
        alt=""
        width={36}
        height={36}
        unoptimized
        className="size-9 shrink-0 rounded-full border border-line object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-paper"
    >
      {orgInitials(name)}
    </span>
  );
}

/** The account: its page, the organization list, the public check page and sign-out. */
export function UserMenu({ name, email, avatarUrl, variant = "avatar", className }: UserMenuProps) {
  const { t } = useLanguage();
  const { signOut } = useAuth();
  const card = variant === "card";

  return (
    <Menu>
      <MenuTrigger
        aria-label={t("app.user.menu")}
        className={cn(
          card
            ? "flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-surface data-[state=open]:bg-surface"
            : "rounded-full transition-transform active:scale-95 motion-reduce:active:scale-100",
          className,
        )}
      >
        <Avatar name={name} avatarUrl={avatarUrl} />
        {card && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-ink">{name}</span>
              <span className="block truncate text-xs text-ink-soft">{email}</span>
            </span>
            <ChevronsUpDown className="size-4 shrink-0 text-ink-soft" aria-hidden="true" />
          </>
        )}
      </MenuTrigger>
      <MenuContent
        side={card ? "top" : "bottom"}
        align={card ? "start" : "end"}
        className={card ? "w-[var(--radix-dropdown-menu-trigger-width)]" : "w-64"}
      >
        {!card && (
          <>
            <div className="px-2.5 pb-2 pt-1.5">
              <p className="truncate font-semibold text-ink">{name}</p>
              <p className="truncate text-xs text-ink-soft">{email}</p>
            </div>
            <MenuSeparator />
          </>
        )}
        <MenuItem asChild>
          <Link href="/profile">
            <UserRound className="text-ink-soft" aria-hidden="true" />
            {t("app.user.account")}
          </Link>
        </MenuItem>
        <MenuItem asChild>
          <Link href="/dashboard?semua=1">
            <LayoutGrid className="text-ink-soft" aria-hidden="true" />
            {t("app.org.all")}
          </Link>
        </MenuItem>
        <MenuItem asChild>
          <Link href="/search">
            <ScanSearch className="text-ink-soft" aria-hidden="true" />
            {t("site.nav.verify")}
          </Link>
        </MenuItem>
        <MenuSeparator />
        <MenuItem onSelect={() => void signOut()}>
          <LogOut className="text-ink-soft" aria-hidden="true" />
          {t("app.user.signOut")}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}
