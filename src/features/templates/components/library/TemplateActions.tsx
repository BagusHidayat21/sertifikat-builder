"use client";

import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, Loader2, MoreHorizontal, PenSquare, Settings2, Stamp, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/app/Menu";
import { orgHref } from "@/components/app/nav";
import { useLanguage } from "@/contexts/language";
import { deleteTemplate, duplicateTemplate } from "../../actions";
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
  const router = useRouter();
  const [dialog, setDialog] = useState<"details" | "delete" | null>(null);
  const [duplicating, setDuplicating] = useState(false);
  const close = (open: boolean) => !open && setDialog(null);

  async function handleDuplicate() {
    if (duplicating) return;
    setDuplicating(true);
    try {
      const result = await duplicateTemplate(slug, template.id);
      if (result.ok && result.id) {
        toast.success(t("app.templates.duplicated"));
        router.push(orgHref(slug, `template/${result.id}`));
        return;
      }
      toast.error(t("app.templates.duplicateFailed"));
    } catch {
      toast.error(t("app.templates.duplicateFailed"));
    } finally {
      setDuplicating(false);
    }
  }

  return (
    <>
      <Menu>
        <MenuTrigger
          disabled={duplicating}
          aria-busy={duplicating}
          aria-label={t("app.list.actionsFor", { name: template.name })}
          className="grid size-8 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-surface hover:text-ink disabled:opacity-60 data-[state=open]:bg-surface"
        >
          {duplicating ? (
            <Loader2
              className="size-4 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
          ) : (
            <MoreHorizontal className="size-4" aria-hidden="true" />
          )}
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
          <MenuItem disabled={duplicating} onSelect={() => void handleDuplicate()}>
            <Copy className="text-ink-soft" aria-hidden="true" />
            {duplicating ? t("app.templates.duplicating") : t("app.templates.duplicate")}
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
