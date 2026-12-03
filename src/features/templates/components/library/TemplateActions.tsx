"use client";

import type { Route } from "next";
import Link from "next/link";
import { MoreHorizontal, PenSquare, Settings2, Stamp, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/app/Menu";
import { useLanguage } from "@/contexts/language";
import { deleteTemplate } from "../../actions";
import { type TemplateDetails, TemplateDetailsDialog } from "./TemplateDetailsDialog";

interface TemplateActionsProps {
  slug: string;
  template: TemplateDetails;
  editorHref: Route;
  issueHref: Route | null;
  canDelete: boolean;
}

/** The "⋯" menu of a template card. */
export function TemplateActions({
  slug,
  template,
  editorHref,
  issueHref,
  canDelete,
}: TemplateActionsProps) {
  const { t } = useLanguage();
  const [dialog, setDialog] = useState<"details" | "delete" | null>(null);
  const close = (open: boolean) => !open && setDialog(null);

  return (
    <>
      <Menu>
        <MenuTrigger
          aria-label={t("app.list.actionsFor", { name: template.name })}
          className="grid size-8 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-surface hover:text-ink data-[state=open]:bg-surface"
        >
          <MoreHorizontal className="size-4" aria-hidden="true" />
        </MenuTrigger>
        <MenuContent align="end" className="min-w-52">
          <MenuItem asChild>
            <Link href={editorHref}>
              <PenSquare className="text-ink-soft" aria-hidden="true" />
              {t("app.templates.editLayout")}
            </Link>
          </MenuItem>
          <MenuItem onSelect={() => setDialog("details")}>
            <Settings2 className="text-ink-soft" aria-hidden="true" />
            {t("app.templates.editDetails")}
          </MenuItem>
          {issueHref && (
            <MenuItem asChild>
              <Link href={issueHref}>
                <Stamp className="text-ink-soft" aria-hidden="true" />
                {t("app.action.issue")}
              </Link>
            </MenuItem>
          )}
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
      <TemplateDetailsDialog
        slug={slug}
        open={dialog === "details"}
        onOpenChange={close}
        template={template}
      />
      <ConfirmDialog
        open={dialog === "delete"}
        onOpenChange={close}
        title={t("app.templates.deleteTitle")}
        body={t("app.templates.deleteBody", { name: template.name })}
        confirmLabel={t("common.delete")}
        onConfirm={async () => {
          const { ok } = await deleteTemplate(slug, template.id);
          if (ok) toast.success(t("app.templates.deleted"));
          else toast.error(t("app.error.delete"));
          return ok;
        }}
      />
    </>
  );
}
