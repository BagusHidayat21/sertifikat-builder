"use client";

import { Eye, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/app/Menu";
import { useLanguage } from "@/contexts/language";
import { deleteRecipient } from "../../actions/crud";
import { RecipientDetailDialog } from "./RecipientDetailDialog";
import { RecipientFormDialog } from "./RecipientFormDialog";
import type { RecipientView } from "./types";

interface RecipientActionsProps {
  slug: string;
  recipient: RecipientView;
  canDelete: boolean;
}

/** The "⋯" menu of one row: details, edit, delete. */
export function RecipientActions({ slug, recipient, canDelete }: RecipientActionsProps) {
  const { t } = useLanguage();
  const [dialog, setDialog] = useState<"detail" | "edit" | "delete" | null>(null);
  const close = (open: boolean) => !open && setDialog(null);

  return (
    <>
      <Menu>
        <MenuTrigger
          aria-label={t("app.list.actionsFor", { name: recipient.name })}
          className="grid size-8 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-surface hover:text-ink data-[state=open]:bg-surface"
        >
          <MoreHorizontal className="size-4" aria-hidden="true" />
        </MenuTrigger>
        <MenuContent align="end" className="min-w-44">
          <MenuItem onSelect={() => setDialog("detail")}>
            <Eye className="text-ink-soft" aria-hidden="true" />
            {t("app.list.view")}
          </MenuItem>
          <MenuItem onSelect={() => setDialog("edit")}>
            <Pencil className="text-ink-soft" aria-hidden="true" />
            {t("common.edit")}
          </MenuItem>
          {canDelete && (
            <>
              <MenuSeparator />
              <MenuItem onSelect={() => setDialog("delete")} className="text-danger">
                <Trash2 aria-hidden="true" />
                {t("common.delete")}
              </MenuItem>
            </>
          )}
        </MenuContent>
      </Menu>

      {dialog === "detail" && (
        <RecipientDetailDialog open onOpenChange={close} recipient={recipient} />
      )}
      {dialog === "edit" && (
        <RecipientFormDialog slug={slug} open onOpenChange={close} recipient={recipient} />
      )}
      {dialog === "delete" && (
        <ConfirmDialog
          open
          onOpenChange={close}
          title={t("app.recipients.deleteTitle")}
          body={t("app.recipients.deleteBody", { name: recipient.name })}
          confirmLabel={t("common.delete")}
          onConfirm={async () => {
            const { ok } = await deleteRecipient(slug, recipient.id);
            if (ok) toast.success(t("app.recipients.deleted"));
            else toast.error(t("app.error.delete"));
            return ok;
          }}
        />
      )}
    </>
  );
}
