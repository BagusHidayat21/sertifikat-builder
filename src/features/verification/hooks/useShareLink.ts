"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/language";

/** How long the copy button says "Copied" before it goes back. */
const COPIED_MS = 2000;

/** Copy the check page address, or open the phone's share sheet. */
export function useShareLink(pageUrl: string, recipientName: string) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), COPIED_MS);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(pageUrl);
      setCopied(true);
    } catch {
      toast.error(t("checkPage.copyFailed"));
    }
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
