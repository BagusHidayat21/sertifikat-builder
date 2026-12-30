"use client";

import { Check, Link2, Loader2, Mail } from "lucide-react";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { AppDialog, dialogBody, dialogFooter } from "@/components/app/AppDialog";
import { SelectField } from "@/components/app/fields";
import { buttonStyles } from "@/components/site/button-styles";
import { inputStyles } from "@/components/site/Field";
import { useLanguage } from "@/contexts/language";
import { isValidEmail } from "@/features/auth";
import { authFetch } from "@/lib/api/auth-fetch";
import { cn } from "@/lib/utils";
import { createInvite } from "../../actions";
import { CopyInviteButton } from "./InviteControls";

type ExpiryOption = 1 | 3 | 7 | 30;
type InviteMode = "link" | "email";

interface BatchEmailResult {
  email: string;
  status: "sent" | "registered" | "failed";
  url?: string;
}

const EXPIRY_OPTIONS: readonly ExpiryOption[] = [1, 3, 7, 30];
const MAX_BATCH_EMAILS = 10;

interface InviteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug: string;
  origin: string;
}

/** Upgraded Invite Dialog supporting configurable expiry, instant QR preview, and multi-email batch invites. */
export function InviteDialog({ open, onOpenChange, slug, origin }: InviteDialogProps) {
  const { t } = useLanguage();
  const [mode, setMode] = useState<InviteMode>("link");
  const [role, setRole] = useState<"staff" | "manager">("staff");
  const [expiresDays, setExpiresDays] = useState<ExpiryOption>(7);
  const [rawEmails, setRawEmails] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [qrData, setQrData] = useState<{ url: string; src: string } | null>(null);
  const [results, setResults] = useState<BatchEmailResult[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!link) return;
    let active = true;
    void QRCode.toDataURL(link, { width: 160, margin: 1 }).then(
      (src) => {
        if (active) setQrData({ url: link, src });
      },
      () => {
        if (active) setQrData(null);
      },
    );
    return () => {
      active = false;
    };
  }, [link]);

  const qrSrc = link && qrData?.url === link ? qrData.src : null;
  const done = Boolean(link) || results.length > 0;

  function resetAndClose(next: boolean) {
    onOpenChange(next);
    if (!next) {
      setMode("link");
      setRole("staff");
      setExpiresDays(7);
      setRawEmails("");
      setEmailError(null);
      setLink(null);
      setResults([]);
    }
  }

  async function handleSubmit() {
    if (mode === "link") {
      setBusy(true);
      const res = await createInvite(slug, role, expiresDays);
      setBusy(false);
      if (res.ok && res.token) setLink(`${origin}/invite/${res.token}`);
      else toast.error(t("app.error.save"));
      return;
    }

    const parsed = [
      ...new Set(
        rawEmails
          .split(/[\s,;]+/)
          .map((e) => e.trim().toLowerCase())
          .filter(Boolean),
      ),
    ];
    if (parsed.length === 0) {
      setEmailError(t("authPage.error.email"));
      return;
    }
    if (parsed.length > MAX_BATCH_EMAILS) {
      setEmailError(t("app.team.multiEmailLimit", { max: MAX_BATCH_EMAILS }));
      return;
    }
    const invalid = parsed.find((e) => !isValidEmail(e));
    if (invalid) {
      setEmailError(`${t("authPage.error.email")} (${invalid})`);
      return;
    }

    setEmailError(null);
    setBusy(true);
    const batchResults: BatchEmailResult[] = [];
    for (const email of parsed) {
      try {
        const res = await authFetch("/api/tenants/invites/send-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug, role, email, expiresDays }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          token?: string;
          emailed?: boolean;
          alreadyRegistered?: boolean;
        };
        if (res.ok && data.ok && data.token) {
          const url = `${origin}/invite/${data.token}`;
          batchResults.push({
            email,
            status: data.emailed ? "sent" : data.alreadyRegistered ? "registered" : "failed",
            url,
          });
        } else {
          batchResults.push({ email, status: "failed" });
        }
      } catch {
        batchResults.push({ email, status: "failed" });
      }
    }
    setBusy(false);
    setResults(batchResults);
    const sentCount = batchResults.filter((r) => r.status === "sent").length;
    if (sentCount > 0) toast.success(t("app.team.inviteEmailed", { email: `${sentCount} email` }));
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={(next) => !busy && resetAndClose(next)}
      title={t("app.team.inviteTitle")}
      size="md"
    >
      <div className={`${dialogBody} space-y-4`}>
        {!done && (
          <div role="group" className="grid grid-cols-2 gap-1.5 rounded-xl border border-line bg-surface p-1">
            {(["link", "email"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => {
                  setMode(m);
                  setEmailError(null);
                }}
                className={cn(
                  "inline-flex h-9 items-center justify-center gap-2 rounded-lg text-xs font-semibold transition-all",
                  mode === m ? "bg-paper text-ink shadow-sm ring-1 ring-line/60" : "text-ink-soft hover:text-ink",
                )}
              >
                {m === "link" ? <Link2 className="size-3.5" aria-hidden="true" /> : <Mail className="size-3.5" aria-hidden="true" />}
                {t(m === "link" ? "app.team.inviteModeLink" : "app.team.inviteModeEmail")}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SelectField
            label={t("app.team.inviteRole")}
            value={role}
            onChange={(e) => setRole(e.target.value === "manager" ? "manager" : "staff")}
            disabled={done}
          >
            <option value="staff">{t("app.role.staff")}</option>
            <option value="manager">{t("app.role.manager")}</option>
          </SelectField>
          <SelectField
            label={t("app.team.inviteExpiryLabel")}
            value={String(expiresDays)}
            onChange={(e) => setExpiresDays(Number(e.target.value) as ExpiryOption)}
            disabled={done}
          >
            {EXPIRY_OPTIONS.map((days) => (
              <option key={days} value={days}>
                {t("app.team.expiryDays", { count: days })}
              </option>
            ))}
          </SelectField>
        </div>

        {mode === "email" && !done && (
          <div className="space-y-1.5">
            <label htmlFor="invite-multi-email" className="block text-sm font-semibold text-ink">
              {t("app.team.multiEmailLabel")}
            </label>
            <textarea
              id="invite-multi-email"
              rows={4}
              value={rawEmails}
              onChange={(e) => {
                setRawEmails(e.target.value);
                setEmailError(null);
              }}
              placeholder={t("app.team.multiEmailPlaceholder")}
              className={cn(inputStyles, "h-auto min-h-[6.5rem] resize-y py-2.5")}
            />
            <p className={cn("text-xs", emailError ? "text-danger" : "text-ink-soft")}>
              {emailError ?? t("app.team.multiEmailHint")}
            </p>
          </div>
        )}

        {link && (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-line bg-surface/60 p-4 sm:flex-row sm:items-start">
            {qrSrc && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qrSrc} alt={t("app.team.qrTitle")} className="size-24 shrink-0 rounded-lg border border-line bg-paper p-1" />
            )}
            <div className="min-w-0 flex-1 space-y-2 text-center sm:text-left">
              <p className="text-sm font-semibold text-ink">{t("app.team.linkReady")}</p>
              <p className="break-all font-mono text-xs text-ink-soft">{link}</p>
              <CopyInviteButton url={link} />
            </div>
          </div>
        )}

        {results.length > 0 && (
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line text-xs">
            {results.map((item) => (
              <li key={item.email} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="truncate font-medium text-ink">{item.email}</p>
                  <p className={cn("inline-flex items-center gap-1", item.status === "sent" ? "text-verified" : item.status === "registered" ? "text-warning" : "text-danger")}>
                    {item.status === "sent" && <Check className="size-3" aria-hidden="true" />}
                    {item.status === "sent"
                      ? t("app.team.inviteEmailed", { email: item.email })
                      : item.status === "registered"
                        ? t("app.team.inviteAlreadyRegistered")
                        : t("app.team.inviteEmailFallback")}
                  </p>
                </div>
                {item.url && <CopyInviteButton url={item.url} />}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={dialogFooter}>
        <button type="button" onClick={() => resetAndClose(false)} className={buttonStyles({ variant: "secondary", size: "sm" })}>
          {t(done ? "common.close" : "common.cancel")}
        </button>
        {!done && (
          <button type="button" onClick={() => void handleSubmit()} disabled={busy} aria-busy={busy} className={buttonStyles({ size: "sm" })}>
            {busy && <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            {t(mode === "email" ? "app.team.sendInvites" : "app.team.createLink")}
          </button>
        )}
      </div>
    </AppDialog>
  );
}
