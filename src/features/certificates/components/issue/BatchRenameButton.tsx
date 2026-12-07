"use client";

import { FolderPen } from "lucide-react";
import { useState } from "react";
import { panelLinkClass } from "@/components/app/Panel";
import { useLanguage } from "@/contexts/language";
import { BatchRenameDialog } from "../list/BatchRenameDialog";

interface BatchRenameButtonProps {
  organizationSlug: string;
  certificateIds: string[];
  currentName: string | null;
}

/** Opens the batch rename dialog for one issue batch (owners and managers only). */
export function BatchRenameButton({
  organizationSlug,
  certificateIds,
  currentName,
}: BatchRenameButtonProps) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={panelLinkClass}>
        <FolderPen aria-hidden="true" />
        {t(currentName ? "app.batch.renameAction" : "app.batch.nameAction")}
      </button>
      {open && (
        <BatchRenameDialog
          key={`${currentName ?? ""}-${certificateIds.length}`}
          open={open}
          onOpenChange={setOpen}
          organizationSlug={organizationSlug}
          certificateIds={certificateIds}
          initialName={currentName}
        />
      )}
    </>
  );
}
