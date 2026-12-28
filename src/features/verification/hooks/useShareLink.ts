"use client";

import { toast } from "sonner";
import { useLanguage } from "@/contexts/language";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";

/** How long the copy button says "Copied" before it goes back. */
const COPIED_MS = 2000;

/** Copy the check page address, or open the phone's share sheet. */
export function useShareLink(pageUrl: string, recipientName: string) {
  const { t } = useLanguage();
  const { isCopied, copy: copyToClipboard } = useCopyToClipboard(COPIED_MS);
  const copied = isCopied();

  async function copy() {
    const ok = await copyToClipboard(pageUrl);
    if (!ok) toast.error(t("checkPage.copyFailed"));
  }

  async function share() {
    try {
      await navigator.share({
        title: t("checkPage.shareTitle", { name: recipientName }),
        url: pageUrl,
      });
    } catch (error) {
      // Closing the share sheet is not an error.
      if ((error as Error).name !== "AbortError") await copy();
    }
  }

  return { copied, copy, share };
}
