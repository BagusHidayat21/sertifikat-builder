"use client";

import { Check, Copy, Share2 } from "lucide-react";
import { useSyncExternalStore } from "react";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import { useShareLink } from "../hooks/useShareLink";

const noSubscribe = () => () => {};
/** Native share sheet exists (phones, some desktops). False on the server, so no mismatch. */
const useCanShare = () =>
  useSyncExternalStore(
    noSubscribe,
    () => typeof navigator.share === "function",
    () => false,
  );

interface ShareLinkProps {
  pageUrl: string;
  recipientName: string;
}

/** Clean read-only monospace verification URL input with 1-click Copy and optional native Share. */
export function ShareLink({ pageUrl, recipientName }: ShareLinkProps) {
  const { t } = useLanguage();
  const { copied, copy, share } = useShareLink(pageUrl, recipientName);
  const canShare = useCanShare();

  return (
    <div className="space-y-2">
      <label htmlFor="check-page-url" className="sr-only">
        {t("checkPage.share.linkLabel")}
      </label>

      <div className="flex items-center gap-1.5 rounded-[10px] border border-line bg-surface p-1 focus-within:border-brand">
        <input
          id="check-page-url"
          readOnly
          value={pageUrl}
          onFocus={(event) => event.currentTarget.select()}
          className="h-8 min-w-0 flex-1 bg-transparent px-2 font-mono text-xs text-ink-soft focus:outline-none"
        />
        <button
          type="button"
          onClick={copy}
          className={cn(
            buttonStyles({
              variant: "secondary",
              size: "sm",
              className: "h-8 min-w-[5.25rem] rounded-[7px] px-2.5 text-xs",
            }),
            copied && "border-verified/40 text-verified",
          )}
        >
          {copied ? (
            <Check className="size-3.5 text-verified" aria-hidden="true" />
          ) : (
            <Copy className="size-3.5" aria-hidden="true" />
          )}
          {copied ? t("checkPage.share.copied") : t("checkPage.share.copy")}
        </button>
      </div>

      {/* Announces the copy for screen readers; the button label changes for everyone else. */}
      <p aria-live="polite" className="sr-only">
        {copied ? t("checkPage.linkCopied") : ""}
      </p>

      {canShare && (
        <button
          type="button"
          onClick={share}
          className={buttonStyles({
            variant: "ghost",
            size: "sm",
            className: "h-9 w-full text-xs text-ink-soft hover:text-ink",
          })}
        >
          <Share2 className="size-3.5" aria-hidden="true" />
          {t("checkPage.share")}
        </button>
      )}
    </div>
  );
}
