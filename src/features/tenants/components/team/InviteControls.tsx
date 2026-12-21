"use client";

import { Check, Copy, Link2, Loader2, Trash2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AppDialog, dialogBody, dialogFooter } from "@/components/app/AppDialog";
import { SelectField } from "@/components/app/fields";
import { Field } from "@/components/site/Field";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { isValidEmail } from "@/features/auth/errors";
import { authFetch } from "@/lib/api/auth-fetch";
import { createInvite, pruneInactiveInvites, revokeInvite } from "../../actions";

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Copy an invite link to the clipboard, with a short "copied" state. */
export function CopyInviteButton({ url }: { url: string }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        if (await copy(url)) {
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } else toast.error(t("app.team.copyFailed"));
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
      className="grid size-9 shrink-0 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-surface hover:text-danger"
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

/** "Invite" button: pick a role, optionally email the invite via Supabase Auth, or get a link to share. */
export function InviteButton({ slug, origin }: { slug: string; origin: string }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<"staff" | "manager">("staff");
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailedTo, setEmailedTo] = useState<string | null>(null);
  const [alreadyRegistered, setAlreadyRegistered] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function change(next: boolean) {
    setOpen(next);
    if (!next) {
      setLink(null);
      setEmail("");
      setEmailError(null);
      setEmailedTo(null);
      setAlreadyRegistered(false);
      setRole("staff");
    }
  }

  async function create() {
    const trimmed = email.trim().toLowerCase();
    if (trimmed && !isValidEmail(trimmed)) {
      setEmailError(t("authPage.error.email"));
      return;
    }
    setEmailError(null);
    setBusy(true);

    if (trimmed) {
      try {
        const res = await authFetch("/api/tenants/invites/send-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug, role, email: trimmed }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          token?: string;
          emailed?: boolean;
          alreadyRegistered?: boolean;
        };
        if (res.ok && data.ok && data.token) {
          setLink(`${origin}/invite/${data.token}`);
          if (data.emailed) {
            setEmailedTo(trimmed);
            toast.success(t("app.team.inviteEmailed", { email: trimmed }));
          } else if (data.alreadyRegistered) {
            setAlreadyRegistered(true);
          } else {
            toast.error(t("app.team.inviteEmailFallback"));
          }
        } else {
          toast.error(t("app.error.save"));
        }
      } catch {
        toast.error(t("app.error.save"));
      } finally {
        setBusy(false);
      }
      return;
    }

    const result = await createInvite(slug, role);
    setBusy(false);
    if (result.ok && result.token) setLink(`${origin}/invite/${result.token}`);
    else toast.error(t("app.error.save"));
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={buttonStyles({ size: "sm" })}>
        <Link2 aria-hidden="true" />
        {t("app.team.invite")}
      </button>
      <AppDialog
        open={open}
        onOpenChange={change}
        title={t("app.team.inviteTitle")}
        description={t("app.team.inviteLead")}
        size="sm"
      >
        <div className={`${dialogBody} space-y-4`}>
          <SelectField
            label={t("app.team.inviteRole")}
            value={role}
            onChange={(event) => setRole(event.target.value === "manager" ? "manager" : "staff")}
            disabled={Boolean(link)}
            hint={t(role === "manager" ? "app.team.roleInfo.manager" : "app.team.roleInfo.staff")}
          >
            <option value="staff">{t("app.role.staff")}</option>
            <option value="manager">{t("app.role.manager")}</option>
          </SelectField>
          <Field
            label={t("app.team.inviteEmailLabel")}
            type="email"
            name="invite-email"
            inputMode="email"
            placeholder="nama@domain.com"
            hint={t("app.team.inviteEmailHint")}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setEmailError(null);
            }}
            error={emailError ?? undefined}
            disabled={Boolean(link)}
          />
          {link && (
            <div className="rounded-xl border border-line bg-surface p-3">
              <p className="text-sm font-semibold text-ink">
                {emailedTo
                  ? t("app.team.inviteEmailed", { email: emailedTo })
                  : alreadyRegistered
                    ? t("app.team.inviteAlreadyRegistered")
                    : t("app.team.linkReady")}
              </p>
              <p className="mt-1 break-all font-mono text-xs text-ink-soft">{link}</p>
              <div className="mt-3">
                <CopyInviteButton url={link} />
              </div>
            </div>
          )}
        </div>
        <div className={dialogFooter}>
          <button
            type="button"
            onClick={() => change(false)}
            className={buttonStyles({ variant: "secondary", size: "sm" })}
          >
            {t(link ? "common.close" : "common.cancel")}
          </button>
          {!link && (
            <button
              type="button"
              onClick={() => void create()}
              disabled={busy}
              aria-busy={busy}
              className={buttonStyles({ size: "sm" })}
            >
              {busy && (
                <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
              )}
              {t(email.trim() ? "app.team.sendInviteEmail" : "app.team.createLink")}
            </button>
          )}
        </div>
      </AppDialog>
    </>
  );
}
