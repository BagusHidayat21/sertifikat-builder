"use client";

import { FolderPen, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AppDialog, dialogBody, dialogFooter } from "@/components/app/AppDialog";
import { Field } from "@/components/site/Field";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { renameCertificateBatch } from "../../actions/bulk";

interface BatchRenameDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationSlug: string;
  certificateIds: string[];
  initialName?: string | null;
  onSuccess?: () => void;
}

/**
 * Dialog for owners/managers to assign, rename, or clear the batch/group name of one or more
 * certificates (used from both Issue History and the Certificates selection bar).
 */
export function BatchRenameDialog({
  open,
  onOpenChange,
  organizationSlug,
  certificateIds,
  initialName,
  onSuccess,
}: BatchRenameDialogProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const [name, setName] = useState(initialName ?? "");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving || certificateIds.length === 0) return;
    setSaving(true);
    try {
      const result = await renameCertificateBatch(organizationSlug, {
        certificateIds,
        batchName: name.trim(),
      });
      if (!result.ok) {
        toast.error(t("app.batch.renameFailed"));
        return;
      }
      toast.success(
        name.trim()
          ? t("app.batch.renameSaved", { count: result.updated, name: name.trim() })
          : t("app.batch.renameCleared", { count: result.updated }),
      );
      onOpenChange(false);
      onSuccess?.();
      router.refresh();
    } catch (error) {
      console.error("[certificates] rename batch failed:", error);
      toast.error(t("app.batch.renameFailed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={(next) => !saving && onOpenChange(next)}
      title={t("app.batch.renameTitle")}
      description={t("app.batch.renameLead", { count: certificateIds.length })}
    >
      <form onSubmit={(e) => void handleSubmit(e)}>
        <div className={dialogBody}>
          <Field
            label={t("app.batch.fieldLabel")}
            placeholder={t("app.batch.placeholder")}
            hint={t("app.batch.renameHint")}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            autoFocus
          />
        </div>
        <div className={dialogFooter}>
          <button
            type="button"
            disabled={saving}
            onClick={() => onOpenChange(false)}
            className={buttonStyles({ variant: "ghost", size: "sm" })}
          >
            {t("app.certs.select.clear")}
          </button>
          <button
            type="submit"
            disabled={saving || certificateIds.length === 0}
            className={buttonStyles({ size: "sm" })}
          >
            {saving ? (
              <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <FolderPen aria-hidden="true" />
            )}
            {t("app.batch.save")}
          </button>
        </div>
      </form>
    </AppDialog>
  );
}
