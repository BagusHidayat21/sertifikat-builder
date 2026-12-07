"use client";

import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * Dropdown menu in the app's look (Radix underneath: keyboard, focus and Esc handled). The shadcn
 * `ui/dropdown-menu` still carries the legacy colours, so app code uses these instead.
 */
export const Menu = DropdownMenu.Root;
export const MenuTrigger = DropdownMenu.Trigger;
export const MenuGroup = DropdownMenu.Group;

export function MenuContent({
  className,
  sideOffset = 6,
  portal = true,
  ...props
}: ComponentProps<typeof DropdownMenu.Content> & {
  /** Render via Portal (default). Set false inside a modal Sheet so outside-click detection keeps working. */
  portal?: boolean;
}) {
  const content = (
    <DropdownMenu.Content
      sideOffset={sideOffset}
      className={cn(
        "pointer-events-auto z-[60] min-w-56 overflow-hidden rounded-xl border border-line bg-paper p-1.5 text-sm text-ink shadow-[0_12px_32px_-12px_rgb(14_42_71/0.35)]",
        "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 motion-safe:data-[side=bottom]:slide-in-from-top-1 motion-safe:data-[side=top]:slide-in-from-bottom-1 motion-reduce:animate-none",
        className,
      )}
      {...props}
    />
  );

  return portal ? <DropdownMenu.Portal>{content}</DropdownMenu.Portal> : content;
}

export function MenuItem({ className, ...props }: ComponentProps<typeof DropdownMenu.Item>) {
  return (
    <DropdownMenu.Item
      className={cn(
        "flex cursor-default select-none items-center gap-2.5 rounded-lg px-2.5 py-2 outline-none data-[disabled]:opacity-50 data-[highlighted]:bg-surface [&_svg]:size-4 [&_svg]:shrink-0",
        className,
      )}
      {...props}
    />
  );
}

export function MenuLabel({ className, ...props }: ComponentProps<typeof DropdownMenu.Label>) {
  return (
    <DropdownMenu.Label
      className={cn("px-2.5 pb-1.5 pt-2 text-xs font-semibold text-ink-soft", className)}
      {...props}
    />
  );
}

export function MenuSeparator({
  className,
  ...props
}: ComponentProps<typeof DropdownMenu.Separator>) {
  return <DropdownMenu.Separator className={cn("my-1.5 h-px bg-line", className)} {...props} />;
}
