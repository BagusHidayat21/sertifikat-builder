"use client";

import { AlertTriangle, Loader2 } from "lucide-react";
import { useActionState, useState } from "react";
import { toast } from "sonner";
import { AppDialog, dialogBody, dialogFooter } from "@/components/app/AppDialog";
import { TextareaField } from "@/components/app/fields";
import { Field } from "@/components/site/Field";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { useActionDone } from "@/hooks/useActionDone";
import { FormAlert } from "@/features/auth";
import { type SaveRecipientState, saveRecipient } from "../../actions/crud";
import { checkDuplicateRecipients } from "../../actions/import";
import type { MemberField } from "../../service";
import type { RecipientView } from "./types";

interface RecipientFormDialogProps {
  slug: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The recipient to edit; absent to add a new one. */
  recipient?: RecipientView;
}

/** Add or edit a recipient. The form posts to a Server Action, so the list refreshes by itself. */
export function RecipientFormDialog({
  slug,
  open,
  onOpenChange,
  recipient,
}: RecipientFormDialogProps) {
  const { t } = useLanguage();
  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t(recipient ? "app.recipients.editTitle" : "app.recipients.addTitle")}
      description={t("app.recipients.formLead")}
      size="lg"
    >
      {/* Mounted only while open, so every opening starts with a fresh form state. */}
      <RecipientForm slug={slug} recipient={recipient} onDone={() => onOpenChange(false)} />
    </AppDialog>
  );
}

function RecipientForm({
  slug,
  recipient,
  onDone,
}: {
  slug: string;
  recipient?: RecipientView;
  onDone: () => void;
}) {
  const { t } = useLanguage();
  const [state, action, pending] = useActionState<SaveRecipientState, FormData>(
    saveRecipient.bind(null, slug),
    {},
  );
  const [duplicateNotice, setDuplicateNotice] = useState<"name" | "email" | null>(null);

  async function checkDuplicate(name: string, email: string) {
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (trimmedName.length < 2 && !trimmedEmail) {
      setDuplicateNotice(null);
      return;
    }
    const res = await checkDuplicateRecipients(
      slug,
      [{ name: trimmedName, email: trimmedEmail || null }],
      recipient?.id,
    );
    if (!res.ok) return;
    if (res.emailDuplicates > 0) setDuplicateNotice("email");
    else if (res.nameDuplicates > 0) setDuplicateNotice("name");
    else setDuplicateNotice(null);
  }

  useActionDone(state, () => {
    toast.success(t(recipient ? "app.recipients.saved" : "app.recipients.added"));
    onDone();
  });

  const invalid = (field: MemberField) => state.invalid?.includes(field);
  const error = (field: MemberField, key: Parameters<typeof t>[0]) =>
    invalid(field) ? t(key) : undefined;

  return (
    <form action={action} noValidate>
      <div className={`${dialogBody} space-y-5`}>
        {state.error === "failed" && <FormAlert tone="error">{t("app.error.save")}</FormAlert>}
        {state.error === "forbidden" && (
          <FormAlert tone="error">{t("app.error.forbidden")}</FormAlert>
        )}
        {duplicateNotice && state.error !== "emailTaken" && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-warning/30 bg-warning/10 px-3.5 py-2.5 text-sm text-ink"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            <p>
              {t(
                duplicateNotice === "email"
                  ? "app.recipients.duplicate.emailWarn"
                  : "app.recipients.duplicate.nameWarn",
              )}
            </p>
          </div>
        )}
        {recipient && <input type="hidden" name="id" value={recipient.id} />}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Field
            label={t("app.recipients.field.name")}
            name="name"
            required
            autoComplete="off"
            defaultValue={recipient?.name}
            error={error("name", "app.recipients.error.name")}
            maxLength={200}
            onBlur={(event) => {
              const emailInput = event.currentTarget.form?.elements.namedItem(
                "email",
              ) as HTMLInputElement | null;
              void checkDuplicate(event.currentTarget.value, emailInput?.value ?? "");
            }}
          />
          <Field
            label={t("app.recipients.field.email")}
            name="email"
            type="email"
            autoComplete="off"
            defaultValue={recipient?.email ?? ""}
            error={
              state.error === "emailTaken"
                ? t("app.recipients.error.emailTaken")
                : error("email", "app.recipients.error.email")
            }
            maxLength={254}
            onBlur={(event) => {
              const nameInput = event.currentTarget.form?.elements.namedItem(
                "name",
              ) as HTMLInputElement | null;
              void checkDuplicate(nameInput?.value ?? "", event.currentTarget.value);
            }}
          />
          <Field
            label={t("app.recipients.field.phone")}
            name="phone"
            type="tel"
            autoComplete="off"
            defaultValue={recipient?.phone ?? ""}
            error={error("phone", "app.recipients.error.tooLong")}
            maxLength={30}
          />
          <Field
            label={t("app.recipients.field.organization")}
            name="organization"
            defaultValue={recipient?.organization ?? ""}
            error={error("organization", "app.recipients.error.tooLong")}
            maxLength={200}
          />
          <Field
            label={t("app.recipients.field.job")}
            name="job"
            defaultValue={recipient?.job ?? ""}
            error={error("job", "app.recipients.error.tooLong")}
            maxLength={120}
          />
          <Field
            label={t("app.recipients.field.birth")}
            name="date_of_birth"
            type="date"
            defaultValue={recipient?.dateOfBirth ?? ""}
            error={error("date_of_birth", "app.recipients.error.date")}
          />
          <Field
            label={t("app.recipients.field.city")}
            name="city"
            defaultValue={recipient?.city ?? ""}
            error={error("city", "app.recipients.error.tooLong")}
            maxLength={120}
          />
          <Field
            label={t("app.recipients.field.address")}
            name="address"
            defaultValue={recipient?.address ?? ""}
            error={error("address", "app.recipients.error.tooLong")}
            maxLength={500}
          />
        </div>
        <TextareaField
          label={t("app.recipients.field.notes")}
          name="notes"
          defaultValue={recipient?.notes ?? ""}
          error={error("notes", "app.recipients.error.tooLong")}
          maxLength={1000}
          rows={3}
        />
      </div>
      <div className={dialogFooter}>
        <button
          type="button"
          onClick={onDone}
          className={buttonStyles({ variant: "secondary", size: "sm" })}
        >
          {t("common.cancel")}
        </button>
        <button
          type="submit"
          disabled={pending}
          aria-busy={pending}
          className={buttonStyles({ size: "sm" })}
        >
          {pending && (
            <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          )}
          {t(recipient ? "common.save" : "app.recipients.add")}
        </button>
      </div>
    </form>
  );
}
