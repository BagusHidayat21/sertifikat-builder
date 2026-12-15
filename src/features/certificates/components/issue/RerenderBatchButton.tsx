"use client";

import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { panelLinkClass } from "@/components/app/Panel";
import { useLanguage } from "@/contexts/language";
import { BulkRerenderDialog } from "../list/BulkRerenderDialog";

/** Opens the bulk re-render dialog for every certificate in one issue batch. */
export function RerenderBatchButton({ certificateIds }: { certificateIds: string[] }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={panelLinkClass}>
        <RefreshCw aria-hidden="true" />
        {t("app.batch.rerender")}
      </button>
      {open && (
        <BulkRerenderDialog
          key={`rerender-${certificateIds.length}`}
          open={open}
          onOpenChange={setOpen}
          certificateIds={certificateIds}
        />
      )}
    </>
  );
}
