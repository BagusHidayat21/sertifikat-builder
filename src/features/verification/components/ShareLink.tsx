"use client";

import { Check, Copy, Share2 } from "lucide-react";
import { useSyncExternalStore } from "react";
import { buttonStyles } from "@/components/site/button-styles";
import { inputStyles } from "@/components/site/Field";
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

/** The page address in a read-only field, with copy and (where available) share buttons. */
export function ShareLink({ pageUrl, recipientName }: ShareLinkProps) {
  const { t } = useLanguage();
  const { copied, copy, share } = useShareLink(pageUrl, recipientName);
  const canShare = useCanShare();

  return (
    <div className="space-y-2">
      <label htmlFor="check-page-url" className="sr-only">
        {t("checkPage.share.linkLabel")}
      </label>
      <div className="flex gap-2">
        <input
          id="check-page-url"
          readOnly
          value={pageUrl}
          onFocus={(event) => event.currentTarget.select()}
          className={cn(inputStyles, "h-10 min-w-0 flex-1 text-sm text-ink-soft")}
        />
        <button
          type="button"
          onClick={copy}
          className={buttonStyles({ variant: "secondary", size: "sm", className: "h-10 w-28" })}
        >
          {copied ? (
            <Check className="text-verified" aria-hidden="true" />
          ) : (
            <Copy aria-hidden="true" />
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
          className={buttonStyles({ variant: "ghost", size: "sm", className: "-ml-2" })}
        >
          <Share2 aria-hidden="true" />
          {t("checkPage.share")}
        </button>
      )}
    </div>
  );
}
