"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { useLanguage } from "@/contexts/language";

interface AppSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  /** Short line under the title (also the dialog's accessible description). */
  description?: ReactNode;
  /** Badges or status next to the title. */
  aside?: ReactNode;
  /** Sticky action row at the bottom. */
  footer?: ReactNode;
  /** Panel width on desktop (`md` fits filter drawers, `xl` fits record previews). */
  size?: "md" | "xl";
  children: ReactNode;
}

/**
 * A panel that slides in from the right over the page, for looking at one record without
 * leaving the list (Radix Dialog underneath: focus trap, Esc, aria). Full width on phones.
 */
export function AppSheet({
  open,
  onOpenChange,
  title,
  description,
  aside,
  footer,
  size = "xl",
  children,
}: AppSheetProps) {
  const { t } = useLanguage();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/30 data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          className={`fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-line bg-paper text-ink shadow-[0_0_64px_-24px_rgb(14_42_71/0.45)] data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:duration-200 data-[state=open]:duration-300 motion-safe:data-[state=closed]:slide-out-to-right motion-safe:data-[state=open]:slide-in-from-right ${size === "md" ? "sm:max-w-md" : "sm:max-w-xl"}`}
        >
          <div className="flex items-start gap-3 border-b border-line px-5 py-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <DialogPrimitive.Title className="truncate text-base font-semibold text-ink">
                  {title}
                </DialogPrimitive.Title>
                {aside}
              </div>
              {description ? (
                <DialogPrimitive.Description className="mt-0.5 truncate text-sm text-ink-soft">
                  {description}
                </DialogPrimitive.Description>
              ) : (
                <DialogPrimitive.Description className="sr-only">
                  {title}
                </DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close
              aria-label={t("common.close")}
              className="-mr-1.5 grid size-8 shrink-0 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-surface hover:text-ink"
            >
              <X className="size-4" aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">{children}</div>
          {footer && (
            <div className="flex flex-wrap gap-2 border-t border-line bg-surface/50 px-5 py-3.5">
              {footer}
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
