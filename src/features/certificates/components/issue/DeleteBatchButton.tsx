"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { panelLinkClass } from "@/components/app/Panel";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import { BulkDeleteCertificatesDialog } from "../list/BulkDeleteCertificatesDialog";

interface DeleteBatchButtonProps {
  organizationSlug: string;
  certificateIds: string[];
}

/** One-click batch delete trigger (including optional cleanup of orphan recipients). */
export function DeleteBatchButton({ organizationSlug, certificateIds }: DeleteBatchButtonProps) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [remainingIds, setRemainingIds] = useState<string[]>(certificateIds);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setRemainingIds(certificateIds);
          setOpen(true);
        }}
        className={cn(panelLinkClass, "text-danger hover:text-danger")}
      >
        <Trash2 aria-hidden="true" />
        {t("app.batch.delete")}
      </button>
      {open && (
        <BulkDeleteCertificatesDialog
          key={`del-batch-${remainingIds.join(",")}`}
          open={open}
          onOpenChange={setOpen}
          certificateIds={remainingIds}
          organizationSlug={organizationSlug}
          defaultCleanupOrphans
          onAllDeleted={() => setOpen(false)}
          onPartialDeleted={(failedIds) => setRemainingIds(failedIds)}
        />
      )}
    </>
  );
}
