"use client";

import { Loader2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import { AppDialog, dialogBody, dialogFooter } from "./AppDialog";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  body: string;
  confirmLabel: string;
  /** Runs on confirm; the dialog closes when it resolves to true. */
  onConfirm: () => Promise<boolean>;
  tone?: "danger" | "default";
  /** Optional extra controls rendered below the body text (e.g. secondary options). */
  children?: ReactNode;
}

/** "Are you sure?" before an action that cannot be undone. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  body,
  confirmLabel,
  onConfirm,
  tone = "danger",
  children,
}: ConfirmDialogProps) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    const done = await onConfirm();
    setBusy(false);
    if (done) onOpenChange(false);
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={(next) => !busy && onOpenChange(next)}
      title={title}
      size="sm"
    >
      <div className={cn(dialogBody, "space-y-3")}>
        <p className="text-[0.9375rem] leading-relaxed text-ink-soft">{body}</p>
        {children}
      </div>
      <div className={dialogFooter}>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          disabled={busy}
          className={buttonStyles({ variant: "secondary", size: "sm" })}
        >
          {t("common.cancel")}
        </button>
        <button
          type="button"
          onClick={() => void confirm()}
          disabled={busy}
          aria-busy={busy}
          className={buttonStyles({
            size: "sm",
            className: tone === "danger" ? "bg-danger text-paper hover:bg-danger/90" : undefined,
          })}
        >
          {busy && (
            <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          )}
          {confirmLabel}
        </button>
      </div>
    </AppDialog>
  );
}
