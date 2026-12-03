"use client";

import Link from "next/link";
import { LayoutGrid, LogOut, ScanSearch, UserRound } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/language";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "./Menu";
import { orgInitials } from "./OrgMark";

interface UserMenuProps {
  name: string;
  email: string;
}

/** Avatar button with the account, the organization list, the public check page and sign-out. */
export function UserMenu({ name, email }: UserMenuProps) {
  const { t } = useLanguage();
  const { signOut } = useAuth();

  return (
    <Menu>
      <MenuTrigger
        aria-label={t("app.user.menu")}
        className="grid size-9 place-items-center rounded-full bg-ink text-xs font-bold text-paper transition-transform active:scale-95 motion-reduce:active:scale-100"
      >
        <span aria-hidden="true">{orgInitials(name)}</span>
      </MenuTrigger>
      <MenuContent align="end" className="w-64">
        <div className="px-2.5 pb-2 pt-1.5">
          <p className="truncate font-semibold text-ink">{name}</p>
          <p className="truncate text-xs text-ink-soft">{email}</p>
        </div>
        <MenuSeparator />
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
