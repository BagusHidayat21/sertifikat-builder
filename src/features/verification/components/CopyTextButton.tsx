"use client";

import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { cn } from "@/lib/utils";

interface CopyTextButtonProps {
  value: string;
  label: string;
  copiedAnnouncement: string;
  failedAnnouncement: string;
}

/** Compact 1-click copy icon button (used next to the certificate number on /cek). */
export function CopyTextButton({
  value,
  label,
  copiedAnnouncement,
  failedAnnouncement,
}: CopyTextButtonProps) {
  const { isCopied, copy } = useCopyToClipboard(2000);
  const copied = isCopied();

  async function handleCopy() {
    const ok = await copy(value);
    if (!ok) toast.error(failedAnnouncement);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void handleCopy()}
        aria-label={label}
        title={label}
        className={cn(
          "inline-flex size-7 shrink-0 items-center justify-center rounded-md text-ink-soft transition-colors hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
          copied && "text-verified hover:text-verified",
        )}
      >
        {copied ? (
          <Check className="size-3.5" aria-hidden="true" />
        ) : (
          <Copy className="size-3.5" aria-hidden="true" />
        )}
      </button>
      <span aria-live="polite" className="sr-only">
        {copied ? copiedAnnouncement : ""}
      </span>
    </>
  );
}
