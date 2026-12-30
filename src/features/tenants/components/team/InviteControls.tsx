"use client";

import { Check, Copy, Link2, Loader2, Trash2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { pruneInactiveInvites, revokeInvite } from "../../actions";
import { InviteDialog } from "./InviteDialog";

/** Copy an invite link to the clipboard, with a short "copied" state. */
export function CopyInviteButton({ url }: { url: string }) {
  const { t } = useLanguage();
  const { isCopied, copy } = useCopyToClipboard(2000);
  const copied = isCopied();
  return (
    <button
      type="button"
      onClick={async () => {
        if (!(await copy(url))) toast.error(t("app.team.copyFailed"));
      }}
      className={buttonStyles({ variant: "secondary", size: "sm" })}
    >
      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      <span aria-live="polite">{t(copied ? "app.team.copied" : "app.team.copy")}</span>
    </button>
  );
}

/** Stops an invite link. */
export function RevokeInviteButton({ slug, inviteId }: { slug: string; inviteId: string }) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      aria-label={t("app.team.revoke")}
      title={t("app.team.revoke")}
      onClick={async () => {
        setBusy(true);
        const { ok } = await revokeInvite(slug, inviteId);
        setBusy(false);
        if (ok) toast.success(t("app.team.revoked"));
        else toast.error(t("app.error.save"));
      }}
      className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-surface hover:text-danger"
    >
      {busy ? (
        <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
      ) : (
        <X className="size-4" aria-hidden="true" />
      )}
    </button>
  );
}

/** Permanently clears revoked and expired invites for the organization. */
export function PruneInvitesButton({ slug }: { slug: string }) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      aria-busy={busy}
      onClick={async () => {
        setBusy(true);
        const result = await pruneInactiveInvites(slug);
        setBusy(false);
        if (result.ok) toast.success(t("app.team.prunedInvites", { count: result.deleted }));
        else toast.error(t("app.error.delete"));
      }}
      className={buttonStyles({ variant: "ghost", size: "sm" })}
    >
      {busy ? (
        <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
      ) : (
        <Trash2 aria-hidden="true" />
      )}
      {t("app.team.pruneInvites")}
    </button>
  );
}

/** "Invite" button opening the upgraded multi-mode InviteDialog. */
export function InviteButton({ slug, origin }: { slug: string; origin: string }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={buttonStyles({ size: "sm" })}>
        <Link2 aria-hidden="true" />
        {t("app.team.invite")}
      </button>
      <InviteDialog open={open} onOpenChange={setOpen} slug={slug} origin={origin} />
    </>
  );
}
